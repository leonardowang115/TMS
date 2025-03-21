function logmsg(msg) {
    common.getLogger("**********dataMigrationCommon.js**********").info(msg);
}

//老系统获取新系统位置表信息公共方法
common.getMdLocationDataFrom4Sys = function($, locNameList){
  var mdLocationDataMap = common.hashMap();

  if (locNameList.length > 0) {
    var mdLocData1 = $.queryService.select("md_location").in("name", locNameList).findAll();

    var noDataLocNameList1 = common.arrayList();//未根据name找到运输点，则可能是港口
    for (var i = 0; i < locNameList.length; i++) {
      var flag = true;
      for (var j = 0; j < mdLocData1.length; j++) {
        if (locNameList[i] == mdLocData1[j].name) {
          var map = common.hashMap();
          map.put("md_location_id", mdLocData1[j].id);
          map.put("md_location_name", mdLocData1[j].name);
          map.put("md_location_city", mdLocData1[j].city);
          map.put("md_location_district", mdLocData1[j].district);
          map.put("md_location_country", mdLocData1[j].country);
          mdLocationDataMap.put(mdLocData1[j].name, map);
          flag = false;
          break;
        }
      }
      if (flag) {
        noDataLocNameList1.add(locNameList[i]);
      }
    }

    // logmsg("=====1111=====mdLocationDataMap======" + mdLocationDataMap);
    if (noDataLocNameList1.length > 0) {
      var mdLocationPortDataMap = common.getMdLocationPortDataFrom4Sys($, noDataLocNameList1);
      for (var key in mdLocationPortDataMap) {
        mdLocationDataMap.put(key, mdLocationPortDataMap.get(key));
      }
    }
  }

  // logmsg("=====2222=====mdLocationDataMap======" + mdLocationDataMap);
  return mdLocationDataMap;
}

//老系统获取新系统位置表-交通港信息公共方法
common.getMdLocationPortDataFrom4Sys = function($, portNameList){
  var mdLocationPortDataMap = common.hashMap();

  if (portNameList.length > 0) {
    var mdLocPortData = $.queryService.select("md_location").in("original_name", portNameList).eq("type", "port").findAll();
    for (var i = 0; i < portNameList.length; i++) {
      // logmsg("==========portNameList[i]======" + portNameList[i]);
      var flag = true;
      for (var j = 0; j < mdLocPortData.length; j++) {
        if (portNameList[i] == mdLocPortData[j].original_name) {
          var map = common.hashMap();
          map.put("md_location_id", mdLocPortData[j].id);
          map.put("md_location_name", mdLocPortData[j].name);
          map.put("md_location_city", mdLocPortData[j].city);
          map.put("md_location_district", mdLocPortData[j].district);
          map.put("md_location_country", mdLocPortData[j].country);
          mdLocationPortDataMap.put(portNameList[i], map);
          flag = false;
          break;
        }
      }
      if (flag) {
        mdLocationPortDataMap.put(portNameList[i], "noMdLocData");
      }
    }
  }

  // logmsg("==========mdLocationPortDataMap======" + mdLocationPortDataMap);
  return mdLocationPortDataMap;
}

//老系统获取新系统位置表-城市信息公共方法
common.getMdLocationCityDataFrom4Sys = function($, cityNameList){
  var mdLocationCityDataMap = common.hashMap();

  if (portNameList.length > 0) {

  }
  return mdLocationCityDataMap;
}
