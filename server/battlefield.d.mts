import type { FieldProgress } from '../shared/fieldRules.mjs';
import type { ClientToServerMessage, FieldState, FieldEffect } from '../src/network/roomProtocol';

interface LocalAccount { gold: number; battlefield?: FieldProgress }
type Output = { type:'field_state';state:FieldState } | { type:'field_fx';fx:FieldEffect }
  | { type:'field_progress'; progress:FieldProgress; message:string; gold:number };
interface Manager {
  authStore: {
    getAccountById(id:string):LocalAccount;
    commitWallet(current:LocalAccount,next:LocalAccount):boolean;
  };
  walletSnapshot(id:string):{gold:number};
  sendTo(id:string,msg:Output):void;
}
export class Battlefield {
  constructor(manager:Manager,random?:()=>number);
  join(client:{id:string}):void;
  leave(id:string):void;
  handle(id:string,msg:Extract<ClientToServerMessage,{type:`field_${string}`}>):void;
  tick():void;
}
