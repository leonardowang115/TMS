function logmsg(msg) {
  common.getLogger("**********trina5_common.js**********").info(msg);
}

httpHandlers.getHomeDataOfUser = function($, httpRequest, httpResponse){
  try {
    var spCountSql = "select count(1) as countt from tri_tm_scp_shipping_advice";
    var obCountSql = "select count(1) as countt from tri_tm_order_base";
    var orCountSql = "select count(1) as countt from tri_tm_order_release";
    var bsCountSql = "select count(1) as countt from tri_tm_shipment";

    var spCountList = $.queryService.jdbcTemplate.queryForList(spCountSql);
    var obCountList = $.queryService.jdbcTemplate.queryForList(obCountSql);
    var orCountList = $.queryService.jdbcTemplate.queryForList(orCountSql);
    var bsCountList = $.queryService.jdbcTemplate.queryForList(bsCountSql);

    var map = common.hashMap();
    map.put("result","1");
    map.put("spCount",(!common.isNullOrEmpty(spCountList) && spCountList.length > 0) ? spCountList[0].countt : "0");
    map.put("obCount",(!common.isNullOrEmpty(obCountList) && obCountList.length > 0) ? obCountList[0].countt : "0");
    map.put("orCount",(!common.isNullOrEmpty(orCountList) && orCountList.length > 0) ? orCountList[0].countt : "0");
    map.put("bsCount",(!common.isNullOrEmpty(bsCountList) && bsCountList.length > 0) ? bsCountList[0].countt : "0");
    logmsg("=======homeMap=====" + map)
    var res = common.toJson(map);
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.println(res)
  } catch (e) {
    var res = '报错信息:'+e
    httpResponse.writer.println(res)
  }
}
