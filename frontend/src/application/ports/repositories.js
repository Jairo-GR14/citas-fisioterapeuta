/**
 * @typedef {{user: {id:string,username:string,displayName:string,role:string,
 * patientId:string|null,physiotherapistId:string|null},mode:'mock'}} Session
 * @typedef {{login:(credentials:{username:string,password:string})=>Promise<Session>,
 * logout:()=>Promise<null>,getSession:()=>Promise<Session|null>}} SessionRepository
 * @typedef {{getSnapshot:(scenario:string)=>Promise<{
 * patients:Array,physiotherapists:Array,appointments:Array}>}} DashboardRepository
 *
 * Application depends on these structural ports, never their mock adapters.
 * Credentials are input-only and must never appear in Session or error details.
 */
export {};
