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
          map.put("md_location_code", mdLocData1[j].code);
          map.put("md_location_name", mdLocData1[j].name);
          map.put("md_location_province", mdLocData1[j].province);
          map.put("md_location_city", mdLocData1[j].city);
          map.put("md_location_district", mdLocData1[j].district);
          map.put("md_location_country", mdLocData1[j].country);
          map.put("md_location_description", mdLocData1[j].description);
          map.put("md_location_type", mdLocData1[j].type);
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
    var nameErrorPortList = common.arrayList();
    var mdLocPortData = $.queryService.select("md_location").in("original_name", portNameList).eq("type", "port").findAll();
    for (var i = 0; i < portNameList.length; i++) {
      // logmsg("==========portNameList[i]======" + portNameList[i]);
      var flag = true;
      for (var j = 0; j < mdLocPortData.length; j++) {
        if (portNameList[i] == mdLocPortData[j].original_name) {
          var map = common.hashMap();
          map.put("md_location_id", mdLocPortData[j].id);
          map.put("md_location_code", mdLocPortData[j].code);
          map.put("md_location_name", mdLocPortData[j].name);
          map.put("md_location_province", mdLocPortData[j].province);
          map.put("md_location_city", mdLocPortData[j].city);
          map.put("md_location_district", mdLocPortData[j].district);
          map.put("md_location_country", mdLocPortData[j].country);
          map.put("md_location_description", mdLocPortData[j].description);
          map.put("md_location_type", mdLocPortData[j].type);
          mdLocationPortDataMap.put(portNameList[i], map);
          flag = false;
          break;
        }
      }
      if (flag) {
        //可能老系统表location_name不等于location_xid导致的，收集起来重新处理
        nameErrorPortList.add(portNameList[i]);
        // mdLocationPortDataMap.put(portNameList[i], "noMdLocData");
      }
    }

    if (nameErrorPortList.length > 0) {
      var errorNamePortStr = '';
      for (var i = 0; i < nameErrorPortList.length; i++) {
        if (i == 0) {
          errorNamePortStr = nameErrorPortList[i];
        }else {
          errorNamePortStr = errorNamePortStr + "','" + nameErrorPortList[i];
        }
      }
      if (errorNamePortStr != '') {
        var sql = "select location_xid from location@otmoldprod where location_name in ('"+ errorNamePortStr +"') and attribute5 = '交通港'";
        logmsg("=========sql=========" + sql)
        var list = $.queryService.jdbcTemplate.queryForList(sql);

        var nameErrorPortXidList = common.arrayList();
        for (var i = 0; i < list.length; i++) {
          nameErrorPortXidList.add(list[i].location_xid)
        }
        if (nameErrorPortXidList.length > 0) {
          var nameErrorPortNewDataList = $.queryService.select("md_location").in("name", nameErrorPortXidList).eq("type", "port").eq("data_source", "TMS4").findAll();

          for (var i = 0; i < nameErrorPortList.length; i++) {
            // logmsg("==========nameErrorPortList[i]======" + nameErrorPortList[i]);
            var flag = true;
            for (var j = 0; j < nameErrorPortNewDataList.length; j++) {
              if (nameErrorPortList[i] == nameErrorPortNewDataList[j].full_name) {
                var map = common.hashMap();
                map.put("md_location_id", nameErrorPortNewDataList[j].id);
                map.put("md_location_code", nameErrorPortNewDataList[j].code);
                map.put("md_location_name", nameErrorPortNewDataList[j].name);
                map.put("md_location_province", nameErrorPortNewDataList[j].province);
                map.put("md_location_city", nameErrorPortNewDataList[j].city);
                map.put("md_location_district", nameErrorPortNewDataList[j].district);
                map.put("md_location_country", nameErrorPortNewDataList[j].country);
                map.put("md_location_description", nameErrorPortNewDataList[j].description);
                map.put("md_location_type", nameErrorPortNewDataList[j].type);
                mdLocationPortDataMap.put(nameErrorPortList[i], map);
                flag = false;
                break;
              }
            }
            if (flag) {
              mdLocationPortDataMap.put(nameErrorPortList[i], "noMdLocData");
            }
          }
        }
      }
    }
  }

  // logmsg("==========mdLocationPortDataMap======" + mdLocationPortDataMap);
  return mdLocationPortDataMap;
}

//老系统获取新系统位置表-城市信息公共方法
common.getMdLocationCityDataFrom4Sys = function($, cityNameList){
  var mdLocationCityDataMap = common.hashMap();

  var mdCityDivision = $.queryService.select("md_location").eq("type", "division").eq("division_type", "city").findAll();
  if (cityNameList.length > 0) {
    for (var i = 0; i < cityNameList.length; i++) {
      if (!common.isNullOrEmpty(cityNameList[i])) {
        var cityName = cityNameList[i];
        var flag = true;
        for (var j = 0; j < mdCityDivision.length; j++) {
          if (!common.isNullOrEmpty(mdCityDivision[j].name)) {
            if (mdCityDivision[j].name.indexOf(cityName) >= 0) {
              var map = common.hashMap();
              map.put("md_location_id", mdCityDivision[j].id);
              map.put("md_location_code", mdCityDivision[j].code);
              map.put("md_location_name", mdCityDivision[j].name);
              map.put("md_location_country", mdCityDivision[j].country);
              map.put("md_location_province", mdCityDivision[j].province);
              map.put("md_location_city", mdCityDivision[j].city);
              map.put("md_location_district", mdCityDivision[j].district);
              map.put("md_location_description", mdCityDivision[j].description);
              map.put("md_location_type", mdCityDivision[j].type);
              mdLocationCityDataMap.put(cityNameList[i], map);
              flag = false;
              break;
            }
          }
        }

        if (flag) {
          mdLocationCityDataMap.put(cityNameList[i], "noMdCityData");
        }
      }
    }
  }
  return mdLocationCityDataMap;
}
