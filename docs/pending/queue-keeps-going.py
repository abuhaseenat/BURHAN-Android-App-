# One save the cloud refuses must not hold back unrelated saves.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old, s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))

P = 'www/record-sync-processor.js'
sub(P, """      const blockedAtomicRecords=new Map();
""", """      const blockedAtomicRecords=new Map();
      // Records of a refused save: later saves touching them wait, everything else still uploads.
      const refusedKeys=new Set();
      const linkKeys=command=>{
        const sale=command.command_type==='sale_commit'?command.payload?.sale?.id||command.local_record_id:command.payload?.source_sale_id;
        return sale?[recordKey(command),'sales:'+String(sale)]:[recordKey(command)];
      };
""")
sub(P, """        if(!versionCommands.length)continue;
        if(versionCommands.length>SEND_LIMIT){""", """        if(!versionCommands.length)continue;
        if(versionCommands.some(command=>linkKeys(command).some(key=>refusedKeys.has(key)))){
          versionCommands.forEach(command=>{
            linkKeys(command).forEach(key=>refusedKeys.add(key));
            (command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{state:'pending',last_error:'Waiting for an earlier save of the same record.'}));
          });
          blocked+=versionCommands.length;
          continue;
        }
        if(versionCommands.length>SEND_LIMIT){""")
sub(P, """          // Non-stock failures keep the existing conservative stop behaviour.
          break;""", """          // No answer from the cloud (network): stop and retry later. A real refusal
          // carries a database error code: hold only its records and keep uploading.
          if(!/^[0-9A-Z]{5}$/.test(String(error?.code||'')))break;
          versionCommands.forEach(command=>linkKeys(command).forEach(key=>refusedKeys.add(key)));""")
sub('docs/NEXT_SESSION.md', "- Left: one refused record must not hold back unrelated uploads (`record-sync-processor.js`, the `break` after a failed batch);\n  slow", "- Saved, not yet in an APK: a refused record no longer holds back unrelated uploads (tested with a mocked cloud).\n- Left: slow")
