// One ordered queue for retries. Concurrent callers await the same upload.
export class SyncQueue {
  constructor(items,save,send,status) {
    this.items=items;
    this.save=save;
    this.send=send;
    this.status=status;
    this.running=null;
  }
  enqueue(path,payload) {
    this.items=[...this.items,{id:crypto.randomUUID(),path,payload}];
    this.save(this.items);
    return this.flush();
  }
  flush() {
    if(this.running) return this.running;
    if(!this.items.length) return Promise.resolve();
    this.running=this.drain().finally(()=>{this.running=null;});
    return this.running;
  }
  async drain() {
    while(this.items.length) {
      const item=this.items[0];
      try {
        await this.send(item.path,item.payload);
        this.items=this.items.filter(pending=>pending.id!==item.id);
        this.save(this.items);
        this.status(null);
      } catch(error) {
        this.status(error);
        return;
      }
    }
  }
}
