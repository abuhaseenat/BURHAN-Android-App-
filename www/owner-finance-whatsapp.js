(function () {
  'use strict';

  function ownerAllowed() {
    return !!(window.BURHAN_ACCESS && window.BURHAN_ACCESS.role === 'owner' && window.BURHAN_ACCESS.userId);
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
  function receiptMessage(personLabel, person, reference, payment, remaining, settled) {
    var dateValue = payment && (payment.date || payment.createdAt);
    var dateText = dateValue ? new Date(dateValue).toLocaleString() : 'Not recorded';
    var method = payment && payment.method ? payment.method : '';
    return 'BURHAN BUSINESS STORE\nPAYMENT RECEIPT\n────────────────────\n' +
      personLabel + ': ' + (person || 'Customer') + '\n' +
      'Reference: ' + (reference || '—') + '\n' +
      'Amount received: ' + amount(payment && (payment.amount || payment.received || payment.applied)) + '\n' +
      'Date: ' + dateText + (method ? '\nMethod: ' + method : '') + '\n' +
      '────────────────────\n' +
      (settled ? 'STATUS: FULLY SETTLED' : 'Remaining balance: ' + amount(remaining)) + '\n' +
      (settled ? 'Thank you. Your payment is complete.' : 'Thank you for your payment.') + '\n' +
      'BURHAN BUSINESS STORE';
  }
  function creditStatement(id) {
    if (!ownerAllowed()) return say('This feature is available to the business owner only.');
    var debt = (db.debts || []).find(function (item) { return String(item.id) === String(id); });
    if (!debt) return;
    var payments = Array.isArray(debt.payments) ? debt.payments : [];
    var paymentLines = payments.length ? payments.map(function (p) {
      return (p.date ? new Date(p.date).toLocaleDateString() : 'Date unavailable') +
        ' · ' + amount(p.amount) + (p.method ? ' · ' + p.method : '');
    }).join('\n') : 'No repayments recorded yet.';
    var message = 'BURHAN BUSINESS STORE\nCUSTOMER CREDIT STATEMENT\n────────────────────\n' +
      'Customer: ' + (debt.customer || 'Customer') + '\n' +
      'Sale reference: ' + (debt.saleId || debt.id) + '\n' +
      'Credit date: ' + (debt.date ? new Date(debt.date).toLocaleDateString() : 'Not recorded') + '\n' +
      'Credit amount: ' + amount(debt.total) + '\n' +
      'Total paid: ' + amount(debt.paid) + '\n' +
      'Outstanding: ' + amount(debt.balance) + '\n' +
      'Due date: ' + (debt.dueDate || 'Not set') + '\n' +
      '────────────────────\nPAYMENT HISTORY\n' + paymentLines +
      '\n────────────────────\nThank you for doing business with BURHAN BUSINESS STORE.';
    return openWhatsApp(debt.phone, message);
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
  function creditPaymentNotice(id, index) {
    if (!ownerAllowed()) return say('This feature is available to the business owner only.');
    var debt = (db.debts || []).find(function (item) { return String(item.id) === String(id); });
    if (!debt) return;
    var payments = Array.isArray(debt.payments) ? debt.payments : [];
    var payment = payments[Number(index)];
    if (!payment) return;
    var later = payments.slice(Number(index) + 1).reduce(function (sum, item) { return sum + Number(item.amount || 0); }, 0);
    var remaining = Math.max(0, Number(debt.balance || 0) + later);
    var fullyPaid = remaining <= 0;
    var notice = 'BURHAN BUSINESS STORE — PAYMENT RECEIPT\nCustomer: ' + (debt.customer || 'Customer') +
      '\nPurchase reference: ' + (debt.saleId || debt.id) +
      '\nAmount received: ' + amount(payment.amount) +
      '\nPayment date: ' + new Date(payment.date).toLocaleString() +
      '\n' + (fullyPaid ? 'This credit has been fully settled. Thank you.' : 'Remaining balance: ' + amount(remaining) + '\nThank you for your payment.');
    return askToShare(fullyPaid ? 'Credit fully settled' : 'Credit payment recorded', notice, debt.phone);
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
    var kindControl = document.getElementById('burhanLoanHistoryKind');
    var selectedKind = kindControl ? kindControl.value : 'all';
    if (start && end && start > end) return say('The start date cannot be after the end date.');
    var loans = (data.loans || []).filter(function (loan) { return loan.borrowerId === borrowerId; });
    var repayments = (data.repayments || []).filter(function (r) { return r.borrowerId === borrowerId; });
    var applications = (data.creditApplications || []).filter(function (r) { return r.borrowerId === borrowerId; });
    var events = [];
    loans.forEach(function (loan) {
      events.push({ date: loan.date, label: 'Money lent', kind: 'loan', amount: Number(loan.amount || 0), sign: '+' });
    });
    repayments.forEach(function (repayment) {
      events.push({ date: repayment.date, label: 'Repayment received', kind: 'repayment', amount: Number(repayment.received || repayment.applied || 0), sign: '-' });
    });
    applications.forEach(function (payment) {
      events.push({ date: payment.date, label: 'Credit applied to loan', kind: 'application', amount: Number(payment.amount || 0), sign: '-' });
    });
    events = events.filter(function (event) {
      var eventDate = String(event.date || '').slice(0, 10);
      return (!start || eventDate >= start) && (!end || eventDate <= end) && (selectedKind === 'all' || event.kind === selectedKind);
    }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var issued = events.filter(function (event) { return event.label === 'Money lent'; })
      .reduce(function (sum, event) { return sum + event.amount; }, 0);
    var repaid = events.filter(function (event) { return event.kind === 'repayment'; })
      .reduce(function (sum, event) { return sum + event.amount; }, 0);
    var applied = events.filter(function (event) { return event.kind === 'application'; })
      .reduce(function (sum, event) { return sum + event.amount; }, 0);
    var outstanding = loans.reduce(function (sum, loan) { return sum + loanOutstanding(loan, data); }, 0);
    var period = (start || 'Beginning') + ' to ' + (end || 'Today');
    var filterLabel = selectedKind === 'all' ? 'All transactions' : selectedKind === 'loan' ? 'Loans only' : selectedKind === 'repayment' ? 'Repayments only' : 'Credit applications only';
    var lines = events.length
      ? events.map(function (event) { return event.date + ' · ' + event.label + ' · ' + event.sign + amount(event.amount); }).join('\n')
      : 'No loan transactions found in this date range.';
    var message = 'BURHAN BUSINESS STORE — LOAN HISTORY\nBorrower: ' + borrower.name + '\nPeriod: ' + period + '\nFilter: ' + filterLabel +
      '\n\nMoney lent in period: ' + amount(issued) + '\nRepayments received in period: ' + amount(repaid) + '\nCredit applied in period: ' + amount(applied) +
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
  function enhanceCreditWorkspace() {
    var root = document.getElementById('creditOverviewBody');
    if (!root) return;
    if (!ownerAllowed() || typeof db === 'undefined') {
      root.querySelectorAll('[data-burhan-credit-reminder],[data-burhan-credit-payment]').forEach(function (button) {
        var holder = button.closest('.bfw-credit-payment-notices');
        if (holder) holder.remove(); else button.remove();
      });
      return;
    }
    root.querySelectorAll('.bc-credit-list .bc-card').forEach(function (card) {
      var share = card.querySelector('[data-bc-share]');
      if (!share) return;
      var id = share.getAttribute('data-bc-share');
      var debt = (db.debts || []).find(function (item) { return String(item.id) === String(id); });
      if (!debt) return;
      var actions = card.querySelector('.bc-actions') || card;
      if (Number(debt.balance || 0) > 0 && !card.querySelector('[data-burhan-credit-reminder]')) {
        var reminder = addButton(actions, 'WhatsApp reminder', function () { creditReminder(id); }, 'bc-btn secondary');
        reminder.setAttribute('data-burhan-credit-reminder', 'true');
      }
      var payments = Array.isArray(debt.payments) ? debt.payments : [];
      var holder = card.querySelector('.bfw-credit-payment-notices');
      if (!payments.length) { if (holder) holder.remove(); return; }
      if (!holder) {
        holder = document.createElement('div');
        holder.className = 'bfw-credit-payment-notices';
        holder.style.cssText = 'display:grid;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid #34566a';
        actions.insertAdjacentElement('afterend', holder);
      }
      if (holder.getAttribute('data-count') === String(payments.length)) return;
      holder.replaceChildren();
      var heading = document.createElement('b');
      heading.textContent = 'Payment notices';
      holder.appendChild(heading);
      payments.forEach(function (payment, index) {
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap';
        var detail = document.createElement('span');
        detail.textContent = (payment.date ? new Date(payment.date).toLocaleDateString() : 'Payment') + ' · ' + amount(payment.amount);
        row.appendChild(detail);
        var button = addButton(row, 'Share notice', function () { creditPaymentNotice(id, index); }, 'bc-btn secondary');
        button.setAttribute('data-burhan-credit-payment', 'true');
        holder.appendChild(row);
      });
      holder.setAttribute('data-count', String(payments.length));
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

  function loanPaymentNotice(borrowerId, repaymentId) {
    if (!ownerAllowed()) return say('This feature is available to the business owner only.');
    var data = loanData();
    var borrower = borrowerFor(borrowerId, data);
    var repayment = (data.repayments || []).find(function (item) { return String(item.id) === String(repaymentId); });
    if (!borrower || !repayment) return;
    var loan = (data.loans || []).find(function (item) { return String(item.id) === String(repayment.loanId); });
    var current = loan ? loanOutstanding(loan, data) : 0;
    var sameLoanPayments = (data.repayments || []).filter(function (item) { return String(item.loanId) === String(repayment.loanId); });
    var index = sameLoanPayments.findIndex(function (item) { return String(item.id) === String(repayment.id); });
    var later = sameLoanPayments.slice(index + 1).reduce(function (sum, item) { return sum + Number(item.applied || item.received || 0); }, 0);
    var cutoff = String(repayment.createdAt || repayment.date || '');
    var laterApplications = (data.creditApplications || []).filter(function (item) {
      return String(item.loanId) === String(repayment.loanId) && String(item.createdAt || item.date || '') > cutoff;
    }).reduce(function (sum, item) { return sum + Number(item.amount || 0); }, 0);
    var remaining = Math.max(0, current + later + laterApplications);
    var fullyPaid = remaining <= 0;
    var notice = 'BURHAN BUSINESS STORE — LOAN PAYMENT RECEIPT\\nBorrower: ' + borrower.name +
      '\\nAmount received: ' + amount(repayment.received || repayment.applied) +
      '\\nPayment date: ' + repayment.date +
      '\\n' + (fullyPaid ? 'This loan has been fully repaid. Thank you.' : 'Remaining on this loan: ' + amount(remaining) + '\\nThank you for your payment.');
    return askToShare(fullyPaid ? 'Loan fully repaid' : 'Loan repayment recorded', notice, borrower.phone);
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
      var kindLabel = document.createElement('label');
      kindLabel.textContent = 'Transaction filter';
      var kindSelect = document.createElement('select');
      kindSelect.id = 'burhanLoanHistoryKind';
      [['all','All transactions'],['loan','Loans only'],['repayment','Repayments only'],['application','Credit applied only']].forEach(function (option) {
        var item = document.createElement('option');
        item.value = option[0];
        item.textContent = option[1];
        kindSelect.appendChild(item);
      });
      kindLabel.appendChild(kindSelect);
      section.appendChild(kindLabel);
      addButton(section, 'Share filtered history on WhatsApp', function () { loanHistoryStatement(borrowerId); }, 'ml-primary ml-wide');
      modal.appendChild(section);
      var historyHeading = Array.prototype.find.call(modal.querySelectorAll('h4'), function (item) { return item.textContent.trim() === 'Borrower history'; });
      if (historyHeading) {
        var usedRepayments = [];
        var historyRow = historyHeading.nextElementSibling;
        while (historyRow && historyRow.classList && historyRow.classList.contains('ml-history-row')) {
          var kindLabel = historyRow.querySelector('b');
          if (kindLabel && kindLabel.textContent.trim() === 'Repayment') {
            var dateLabel = historyRow.querySelector('small');
            var dateValue = dateLabel ? dateLabel.textContent.trim() : '';
            var match = (data.repayments || []).find(function (item) {
              return String(item.borrowerId) === String(borrowerId) &&
                String(item.date || '') === dateValue && usedRepayments.indexOf(String(item.id)) < 0;
            });
            if (match) {
              usedRepayments.push(String(match.id));
              addButton(historyRow, 'Share payment notice', function (repaymentId) {
                return function () { loanPaymentNotice(borrowerId, repaymentId); };
              }(match.id), 'ml-small');
            }
          }
          historyRow = historyRow.nextElementSibling;
        }
      }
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
    creditStatement: creditStatement,
    creditPaymentNotice: creditPaymentNotice,
    loanReminder: loanReminder,
    loanPaymentNotice: loanPaymentNotice,
    loanHistoryStatement: loanHistoryStatement
  };
  function installCreditWorkspace() {
    var root = document.getElementById('creditOverviewBody');
    if (!root || root.__burhanCreditWhatsAppObserver) return;
    var observer = new MutationObserver(enhanceCreditWorkspace);
    observer.observe(root, { childList: true, subtree: true });
    root.__burhanCreditWhatsAppObserver = observer;
    enhanceCreditWorkspace();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', installCreditWorkspace, { once: true });
  } else {
    installCreditWorkspace();
  }
  window.addEventListener('burhan-owner-ready', function () {
    enhanceCreditWorkspace();
    if (document.getElementById('debtBookPanel') && !document.getElementById('debtBookPanel').classList.contains('hidden')) {
      if (typeof window.renderDebtBook === 'function') window.renderDebtBook();
    }
  });
  window.addEventListener('burhan-staff-access-ready', function () {
    enhanceCreditWorkspace();
    if (document.getElementById('debtBookPanel') && !document.getElementById('debtBookPanel').classList.contains('hidden')) {
      if (typeof window.renderDebtBook === 'function') window.renderDebtBook();
    }
  });
})();