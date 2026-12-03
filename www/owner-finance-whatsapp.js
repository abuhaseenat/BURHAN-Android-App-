(function () {
  'use strict';

  function ownerAllowed() {
    return !!(window.BURHAN_ACCESS && window.BURHAN_ACCESS.role === 'owner');
  }
  function say(message) {
    if (typeof window.toast === 'function') window.toast(message);
    else console.info(message);
  }
  function phoneNumber(value) {
    if (typeof window.burhanWhatsAppNumber === 'function') return window.burhanWhatsAppNumber(value);
    var digits = String(value || '').replace(/\D/g, '');
    if (digits.charAt(0) === '0') digits = '234' + digits.slice(1);
    return digits.length >= 10 && digits.length <= 15 ? digits : '';
  }
  function amount(value) {
    return typeof window.money === 'function'
      ? window.money(Number(value || 0))
      : '₦' + Number(value || 0).toLocaleString('en-NG');
  }
  async function openWhatsApp(phone, message) {
    if (!ownerAllowed()) {
      say('This sharing feature is available to the business owner only.');
      return false;
    }
    var cleanPhone = phoneNumber(phone);
    if (!cleanPhone) {
      say('Add a valid phone number with the correct country code to this person first.');
      return false;
    }
    try {
      if (typeof window.BURHAN_ANDROID_WHATSAPP_TEXT === 'function') {
        await window.BURHAN_ANDROID_WHATSAPP_TEXT({ phone: cleanPhone, text: String(message || '') });
      } else {
        window.location.href = 'https://wa.me/' + cleanPhone + '?text=' + encodeURIComponent(String(message || ''));
      }
      return true;
    } catch (error) {
      console.error('BURHAN WhatsApp handoff failed:', error);
      say('WhatsApp could not be opened. Check that WhatsApp is installed and the phone number is valid.');
      return false;
    }
  }
  function askToShare(title, message, phone) {
    if (!ownerAllowed()) return;
    if (!phoneNumber(phone)) {
      say('Add a valid WhatsApp number to this person before sharing.');
      return;
    }
    var prompt = typeof window.burhanConfirm === 'function'
      ? window.burhanConfirm({
          title: title,
          message: message + '\n\nWould you like to send this notice through WhatsApp?',
          confirmText: 'Share on WhatsApp',
          cancelText: 'Not now'
        })
      : Promise.resolve(window.confirm(message + '\n\nShare through WhatsApp?'));
    Promise.resolve(prompt).then(function (confirmed) {
      if (confirmed) return openWhatsApp(phone, message);
      return false;
    }).catch(function (error) {
      console.warn('BURHAN payment notice prompt was dismissed:', error);
    });
  }
  function creditReminder(id) {
    if (!ownerAllowed()) return say('This feature is available to the business owner only.');
    var debt = (db.debts || []).find(function (item) { return String(item.id) === String(id); });
    if (!debt || Number(debt.balance || 0) <= 0) return say('This credit has no outstanding balance.');
    var message = 'BURHAN BUSINESS STORE\n\nHello ' + (debt.customer || 'there') + ',\nThis is a friendly reminder about your outstanding shop credit of ' + amount(debt.balance) + '.';
    if (debt.dueDate) message += '\nDue date: ' + debt.dueDate + '.';
    message += '\n\nWhenever convenient, please arrange payment. If you have already paid, kindly disregard this reminder.\nThank you.';
    return openWhatsApp(debt.phone, message);
  }
  function loanData() {
    return (db.moneyLent && typeof db.moneyLent === 'object') ? db.moneyLent : {};
  }
  function loanOutstanding(loan, data) {
    if (window.ML && window.ML._test && typeof window.ML._test.loanOutstanding === 'function') {
      return Number(window.ML._test.loanOutstanding(loan) || 0);
    }
    var paid = (data.repayments || []).filter(function (r) { return r.loanId === loan.id; })
      .reduce(function (sum, r) { return sum + Number(r.applied || r.received || 0); }, 0);
    paid += (data.creditApplications || []).filter(function (r) { return r.loanId === loan.id; })
      .reduce(function (sum, r) { return sum + Number(r.amount || 0); }, 0);
    return Math.max(0, Number(loan.amount || 0) - paid);
  }
  function borrowerFor(id, data) {
    return (data.borrowers || []).find(function (b) { return String(b.id) === String(id); });
  }
  function loanReminder(borrowerId) {
    if (!ownerAllowed()) return say('This feature is available to the business owner only.');
    var data = loanData();
    var borrower = borrowerFor(borrowerId, data);
    if (!borrower) return;
    var loans = (data.loans || []).filter(function (loan) { return loan.borrowerId === borrowerId; });
    var outstanding = loans.reduce(function (sum, loan) { return sum + loanOutstanding(loan, data); }, 0);
    if (outstanding <= 0) return say('This borrower has no outstanding loan.');
    var message = 'BURHAN BUSINESS STORE — PERSONAL LOAN\n\nHello ' + (borrower.name || 'there') + ',\nThis is a friendly reminder that the outstanding balance of the money lent to you is ' + amount(outstanding) + '.\n\nPlease let me know when you are able to make a repayment. If you have already paid, kindly disregard this reminder.\nThank you.';
    return openWhatsApp(borrower.phone, message);
  }
  function loanHistoryStatement(borrowerId) {
    if (!ownerAllowed()) return say('This feature is available to the business owner only.');
    var data = loanData();
    var borrower = borrowerFor(borrowerId, data);
    if (!borrower) return;
    var from = document.getElementById('burhanLoanHistoryFrom');
    var to = document.getElementById('burhanLoanHistoryTo');
    var start = from ? from.value : '';
    var end = to ? to.value : '';
    if (start && end && start > end) return say('The start date cannot be after the end date.');
    var loans = (data.loans || []).filter(function (loan) { return loan.borrowerId === borrowerId; });
    var repayments = (data.repayments || []).filter(function (r) { return r.borrowerId === borrowerId; });
    var applications = (data.creditApplications || []).filter(function (r) { return r.borrowerId === borrowerId; });
    var events = [];
    loans.forEach(function (loan) {
      events.push({ date: loan.date, label: 'Money lent', amount: Number(loan.amount || 0), sign: '+' });
    });
    repayments.forEach(function (repayment) {
      events.push({ date: repayment.date, label: 'Repayment received', amount: Number(repayment.received || repayment.applied || 0), sign: '-' });
    });
    applications.forEach(function (payment) {
      events.push({ date: payment.date, label: 'Credit applied to loan', amount: Number(payment.amount || 0), sign: '-' });
    });
    events = events.filter(function (event) {
      return (!start || String(event.date || '') >= start) && (!end || String(event.date || '') <= end);
    }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var issued = events.filter(function (event) { return event.label === 'Money lent'; })
      .reduce(function (sum, event) { return sum + event.amount; }, 0);
    var repaid = events.filter(function (event) { return event.label !== 'Money lent'; })
      .reduce(function (sum, event) { return sum + event.amount; }, 0);
    var outstanding = loans.reduce(function (sum, loan) { return sum + loanOutstanding(loan, data); }, 0);
    var period = (start || 'Beginning') + ' to ' + (end || 'Today');
    var lines = events.length
      ? events.map(function (event) { return event.date + ' · ' + event.label + ' · ' + event.sign + amount(event.amount); }).join('\n')
      : 'No loan transactions found in this date range.';
    var message = 'BURHAN BUSINESS STORE — LOAN HISTORY\nBorrower: ' + borrower.name + '\nPeriod: ' + period +
      '\n\nMoney lent in period: ' + amount(issued) + '\nRepayments in period: ' + amount(repaid) +
      '\nCurrent outstanding balance: ' + amount(outstanding) + '\n\nTRANSACTIONS\n' + lines + '\n\nThank you.';
    return openWhatsApp(borrower.phone, message);
  }
  function addButton(parent, label, handler, className) {
    var button = document.createElement('button');
    button.type = 'button';
    button.className = className || 'btn secondary small';
    button.textContent = label;
    button.addEventListener('click', handler);
    parent.appendChild(button);
    return button;
  }
  function enhanceDebtBook() {
    if (!ownerAllowed() || typeof db === 'undefined') return;
    var query = (document.getElementById('debtSearch') && document.getElementById('debtSearch').value || '').toLowerCase();
    var visible = (db.debts || []).filter(function (debt) {
      return Number(debt.balance || 0) > 0 && (String(debt.customer || '') + ' ' + String(debt.phone || '')).toLowerCase().includes(query);
    });
    var rows = document.querySelectorAll('#debtList .debtrow');
    rows.forEach(function (row, index) {
      var debt = visible[index];
      if (!debt || row.querySelector('[data-burhan-credit-reminder]')) return;
      var button = addButton(row, 'WhatsApp reminder', function () { creditReminder(debt.id); }, 'btn secondary small');
      button.setAttribute('data-burhan-credit-reminder', 'true');
    });
  }
  if (typeof window.renderDebtBook === 'function' && !window.renderDebtBook.__burhanOwnerWhatsApp) {
    var originalRenderDebtBook = window.renderDebtBook;
    var wrappedRenderDebtBook = function () {
      var result = originalRenderDebtBook.apply(this, arguments);
      enhanceDebtBook();
      return result;
    };
    wrappedRenderDebtBook.__burhanOwnerWhatsApp = true;
    window.renderDebtBook = wrappedRenderDebtBook;
  }
  if (typeof window.debtPayment === 'function' && !window.debtPayment.__burhanOwnerWhatsApp) {
    var originalDebtPayment = window.debtPayment;
    var wrappedDebtPayment = function (id) {
      if (!ownerAllowed()) return originalDebtPayment.apply(this, arguments);
      var debt = (db.debts || []).find(function (item) { return String(item.id) === String(id); });
      var before = debt && Array.isArray(debt.payments) ? debt.payments.length : 0;
      var result = originalDebtPayment.apply(this, arguments);
      var updated = (db.debts || []).find(function (item) { return String(item.id) === String(id); });
      if (updated && Array.isArray(updated.payments) && updated.payments.length > before) {
        var payment = updated.payments[updated.payments.length - 1];
        var fullyPaid = Number(updated.balance || 0) <= 0;
        var notice = 'BURHAN BUSINESS STORE — PAYMENT RECEIPT\nCustomer: ' + updated.customer +
          '\nAmount received: ' + amount(payment.amount) + '\nPayment date: ' + new Date(payment.date).toLocaleString() +
          '\n' + (fullyPaid ? 'This credit has been fully settled. Thank you.' : 'Remaining balance: ' + amount(updated.balance) + '\nThank you for your payment.');
        askToShare(fullyPaid ? 'Credit fully settled' : 'Credit payment recorded', notice, updated.phone);
      }
      return result;
    };
    wrappedDebtPayment.__burhanOwnerWhatsApp = true;
    window.debtPayment = wrappedDebtPayment;
  }

  if (window.ML && typeof window.ML.borrowerDetail === 'function' && !window.ML.borrowerDetail.__burhanOwnerWhatsApp) {
    var originalBorrowerDetail = window.ML.borrowerDetail;
    var wrappedBorrowerDetail = function (borrowerId) {
      var result = originalBorrowerDetail.apply(this, arguments);
      if (!ownerAllowed()) return result;
      var data = loanData();
      var borrower = borrowerFor(borrowerId, data);
      var modal = document.querySelector('#mlModal .ml-modal');
      if (!borrower || !modal || modal.querySelector('[data-burhan-loan-share-tools]')) return result;
      var actions = modal.querySelector('.ml-detail-actions');
      if (actions) {
        var reminder = addButton(actions, 'WhatsApp reminder', function () { loanReminder(borrowerId); }, 'ml-secondary');
        reminder.setAttribute('data-burhan-loan-share-tools', 'reminder');
      }
      var section = document.createElement('section');
      section.setAttribute('data-burhan-loan-share-tools', 'history');
      section.style.cssText = 'margin-top:16px;padding-top:12px;border-top:1px solid #32677c';
      var heading = document.createElement('h4');
      heading.textContent = 'Share loan history';
      section.appendChild(heading);
      var hint = document.createElement('p');
      hint.className = 'ml-help';
      hint.textContent = 'Choose a date range to share only the loan transactions within that period.';
      section.appendChild(hint);
      var fromLabel = document.createElement('label');
      fromLabel.textContent = 'From date';
      var fromInput = document.createElement('input');
      fromInput.type = 'date';
      fromInput.id = 'burhanLoanHistoryFrom';
      fromLabel.appendChild(fromInput);
      section.appendChild(fromLabel);
      var toLabel = document.createElement('label');
      toLabel.textContent = 'To date';
      var toInput = document.createElement('input');
      toInput.type = 'date';
      toInput.id = 'burhanLoanHistoryTo';
      toLabel.appendChild(toInput);
      section.appendChild(toLabel);
      addButton(section, 'Share filtered history on WhatsApp', function () { loanHistoryStatement(borrowerId); }, 'ml-primary ml-wide');
      modal.appendChild(section);
      return result;
    };
    wrappedBorrowerDetail.__burhanOwnerWhatsApp = true;
    window.ML.borrowerDetail = wrappedBorrowerDetail;
  }
  if (window.ML && typeof window.ML.saveRepayment === 'function' && !window.ML.saveRepayment.__burhanOwnerWhatsApp) {
    var originalSaveRepayment = window.ML.saveRepayment;
    var wrappedSaveRepayment = function (event) {
      var loanId = document.getElementById('mlRepayLoan') && document.getElementById('mlRepayLoan').value;
      var beforeCount = (loanData().repayments || []).length;
      var result = originalSaveRepayment.apply(this, arguments);
      var data = loanData();
      if (ownerAllowed() && (data.repayments || []).length > beforeCount) {
        var repayment = data.repayments[data.repayments.length - 1];
        var borrower = borrowerFor(repayment.borrowerId, data);
        var loan = (data.loans || []).find(function (item) { return item.id === loanId; });
        if (borrower && loan) {
          var remaining = loanOutstanding(loan, data);
          var notice = 'BURHAN BUSINESS STORE — LOAN PAYMENT RECEIPT\nBorrower: ' + borrower.name +
            '\nAmount received: ' + amount(repayment.received) + '\nPayment date: ' + repayment.date +
            '\n' + (remaining <= 0 ? 'This loan has been fully repaid. Thank you.' : 'Remaining on this loan: ' + amount(remaining) + '\nThank you for your payment.');
          askToShare(remaining <= 0 ? 'Loan fully repaid' : 'Loan repayment recorded', notice, borrower.phone);
        }
      }
      return result;
    };
    wrappedSaveRepayment.__burhanOwnerWhatsApp = true;
    window.ML.saveRepayment = wrappedSaveRepayment;
  }

  window.BURHAN_OWNER_FINANCE_WHATSAPP = {
    creditReminder: creditReminder,
    loanReminder: loanReminder,
    loanHistoryStatement: loanHistoryStatement
  };
  window.addEventListener('burhan-owner-ready', function () {
    if (document.getElementById('debtBookPanel') && !document.getElementById('debtBookPanel').classList.contains('hidden')) {
      if (typeof window.renderDebtBook === 'function') window.renderDebtBook();
    }
  });
  window.addEventListener('burhan-staff-access-ready', function () {
    if (document.getElementById('debtBookPanel') && !document.getElementById('debtBookPanel').classList.contains('hidden')) {
      if (typeof window.renderDebtBook === 'function') window.renderDebtBook();
    }
  });
})();