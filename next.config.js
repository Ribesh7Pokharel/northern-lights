export default {
  poweredByHeader:false,
  headers:async()=>[{source:'/places/:file*',headers:[{key:'Cache-Control',value:'public, max-age=86400'}]}]
};
