let connection;
export async function db(name,value){
  connection??=new Promise((resolve,reject)=>{
    const open=indexedDB.open('lilt',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('items');
    open.onsuccess=()=>resolve(open.result);open.onerror=()=>reject(open.error);
  });
  const base=await connection;
  return new Promise((resolve,reject)=>{
    const tx=base.transaction('items',value===undefined?'readonly':'readwrite');
    const store=tx.objectStore('items');
    const req=value===undefined?store.get(name):value===null?store.delete(name):store.put(value,name);
    tx.oncomplete=()=>resolve(req.result);tx.onabort=()=>reject(tx.error);
  });
}
export async function writeUnique(folder,stem,extension,blob){
  return navigator.locks.request('lilt-save',async()=>{
    for(let i=0;i<10000;i++){
      const name=stem+(i?' ('+i+')':'')+'.'+extension;
      try{await folder.getFileHandle(name);continue;}
      catch(e){if(e.name==='TypeMismatchError')continue;if(e.name!=='NotFoundError')throw e;}
      const handle=await folder.getFileHandle(name,{create:true});
      const writer=await handle.createWritable();
      try{await writer.write(blob);await writer.close();}
      catch(e){await writer.abort().catch(()=>{});throw e;}
      return name;
    }
    throw Error('Change the recording name.');
  });
}

export async function clearAudio(){
  // Only the cache keys. Keep the selected folder, settings and Reading Mode data.
  await db('folder');
  const base=await connection;
  return new Promise((resolve,reject)=>{
    const tx=base.transaction('items','readwrite');
    tx.objectStore('items').delete(IDBKeyRange.bound('audio:','audio:~'));
    tx.objectStore('items').delete(IDBKeyRange.bound('mix:','mix:~'));
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
  });
}

// Restrict history queries to metadata. Never materialize the audio collection.
export async function listStored(prefix,keysOnly=false){
  await db('folder');
  const base=await connection;
  return new Promise((resolve,reject)=>{
    const tx=base.transaction('items','readonly');
    const store=tx.objectStore('items'),range=IDBKeyRange.bound(prefix,prefix+'\uffff');
    const query=keysOnly?store.getAllKeys(range):store.getAll(range);
    tx.oncomplete=()=>resolve(query.result);tx.onabort=()=>reject(tx.error);
  });
}

// Replace temporary audio with the master and its offsets in one transaction.
// A quota failure leaves every previously cached section intact.
export async function putTogether(pairs){
  await db('folder');
  const base=await connection;
  return new Promise((resolve,reject)=>{
    const tx=base.transaction('items','readwrite');
    tx.oncomplete=resolve;tx.onabort=()=>reject(tx.error);
    try{
      const store=tx.objectStore('items');
      for(const [k,v] of pairs)store.put(v,k);
    }catch(e){tx.abort();reject(e);}
  });
}
