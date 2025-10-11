// Mock expressMiddleware for Apollo Server
export function expressMiddleware(){
  return function _noopMiddleware(_req,_res,next){ next && next(); };
}
export default { expressMiddleware };
