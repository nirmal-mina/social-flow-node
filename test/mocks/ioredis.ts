class MockRedis {
  private store: Record<string,string> = {};
  private ttls: Record<string,number> = {};
  private listeners: Record<string,Function[]> = {};

  constructor() {}

  on(event: string, cb: Function) { (this.listeners[event] = this.listeners[event]||[]).push(cb); return this; }
  emit(event: string, ...args: any[]) { (this.listeners[event]||[]).forEach(l=>l(...args)); }

  get(key: string) { return Promise.resolve(this.store[key] ?? null); }
  set(key: string, value: string) { this.store[key]=value; return Promise.resolve('OK'); }
  setex(key: string, ttl: number, value: string) { this.store[key]=value; this.ttls[key]=ttl; return Promise.resolve('OK'); }
  del(...keys: string[]) { let c=0; keys.forEach(k=>{ if(k in this.store){ delete this.store[k]; c++; }}); return Promise.resolve(c); }
  incrby(key: string, d: number){ const v=(this.store[key]?parseInt(this.store[key],10):0)+d; this.store[key]=String(v); return Promise.resolve(v); }
  decrby(key: string, d: number){ return this.incrby(key,-d); }
  exists(key: string){ return Promise.resolve(key in this.store ? 1 : 0); }
  mget(...keys: string[]){
    // Return array of raw stored strings or null (no JSON parsing here)
    const results = keys.map(k => (k in this.store ? this.store[k] : null));
    return Promise.resolve(results);
  }
  pipeline(){
    const self = this;
    const cmds: any[]=[];
    const api = {
      set(k:string,v:string){ cmds.push(['set',k,v]); return api; },
      setex(k:string,t:number,v:string){ cmds.push(['setex',k,t,v]); return api; },
      async exec(){
        cmds.forEach(([cmd,k,...rest])=>{
          if(cmd==='set') self.store[k]=rest[0];
          if(cmd==='setex'){ const [ttl,val] = rest; self.store[k]=val; self.ttls[k]=ttl; }
        });
        return cmds.map(()=>['OK']);
      }
    };
    return api;
  }
  scanStream(opts:{match:string;count:number}){
    // Support multiple * wildcards by converting glob to regex safely
    const escapeRegex = (s:string)=> s.replace(/[.+?^${}()|[\]\\]/g,'\\$&');
    const pattern = opts.match.split('*').map(escapeRegex).join('.*');
    const regex = new RegExp('^'+pattern+'$');
    const keys = Object.keys(this.store).filter(k=>regex.test(k));
    const listeners:Record<string,Function[]> = {};
    const stream:any = {
      on:(ev:string,cb:Function)=>{ (listeners[ev]=listeners[ev]||[]).push(cb); if(ev==='data'){ // simulate async chunk emission
          setTimeout(()=> cb(keys),0);
          setTimeout(()=> listeners['end']?.forEach(f=>f()),5);
        }
        return stream; },
      emit:(ev:string,...a:any[])=> (listeners[ev]||[]).forEach(f=>f(...a))
    };
    return stream;
  }
  quit(){ return Promise.resolve(); }
}

export default MockRedis;
