function logmsg(msg) {
    common.getLogger("**********cmbuRateDataHandle.js**********").info(msg);
}


//从中间表获取组件陆运费率头
tasks.getCmbuInlandRate4DatasFromMiddle = function($, taskContext, args){
  logmsg("===============getCmbuInlandRate4DatasFromMiddle==============start===========")

  var selectSql = "select rate.*,loc.attribute20 as loc_erp_id from tri_cmbu_inland_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  //所有承运商
  var selectGroupServSql = "select loc.attribute20 from tri_cmbu_inland_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  //所有点到点的始发地目的地地点
  var selectGroupSourceAndDestLocSql = "select * from (select rate.source_location_gid as loc_gid from tri_cmbu_inland_rate_middle rate where rate.source_geo_hierarchy_gid = 'LOCATION' group by rate.source_location_gid UNION select rate.dest_location_gid as loc_gid from tri_cmbu_inland_rate_middle rate where rate.dest_geo_hierarchy_gid = 'LOCATION' group by rate.dest_location_gid) order by loc_gid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  //所有城市到城市的始发城市目的城市数据
  var selectGroupSourceAndDestCitySql = "select * from (select rate.source_city as loc_city from tri_cmbu_inland_rate_middle rate where rate.source_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.source_city UNION select rate.dest_city as loc_city from tri_cmbu_inland_rate_middle rate where rate.dest_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.dest_city) order by loc_city desc";
  logmsg("=========selectGroupSourceAndDestCitySql=========" + selectGroupSourceAndDestCitySql)
  var selectGroupSourceAndDestCityDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestCitySql);

  var checkLocDataMap = common.hashMap();
  var checkCityDataMap = common.hashMap();
  var checkServDataMap = common.hashMap();

  //承运商数据处理
  var attribute20List = common.arrayList();
  for (var i = 0; i < selectGroupServDatas.length; i++) {
    attribute20List.add(selectGroupServDatas[i].attribute20);
  }
  var servDataList = $.queryService.select("md_party").in("refer_id",attribute20List).findAll();
  for (var i = 0; i < servDataList.length; i++) {
    var map = common.hashMap();
    map.put("carrier_id",servDataList[i].id);
    map.put("carrier",servDataList[i].name);
    map.put("carrier_code",servDataList[i].code);
    checkServDataMap.put(servDataList[i].refer_id,map);
  }

  //地址数据处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  //城市数据处理
  var mdCityDivision = $.queryService.select("md_location").eq("type", "division").eq("division_type", "city").findAll();
  var cityNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestCityDatas.length; i++) {
    if (!common.isNullOrEmpty(selectGroupSourceAndDestCityDatas[i].loc_city)) {
      cityNameList.add(selectGroupSourceAndDestCityDatas[i].loc_city);
    }
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, cityNameList);

  logmsg("===============getCmbuInlandRate4DatasFromMiddle===============end============")
}
