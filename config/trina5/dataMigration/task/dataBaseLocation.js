function logmsg(msg) {
    common.getLogger("**********dataBaseLocation.js**********").info(msg);
}

//获取四期普通地址信息进五期
tasks.getLocationFrom4Datas = function($, taskContext, args){
  logmsg("===============getLocationFrom4Datas==============start===========")

  var selectSql = "select loc.location_gid as location_gid, "
                          +"loc.location_xid as location_xid, "
                          +"loc.location_name as location_name, "
                          +"loc.zone1 as zone1, "
                          +"loc.time_zone_gid as time_zone_gid, "
                          +"loc.description as description, "
                          +"loc.attribute5 as attribute5, "
                          +"loc.attribute6 as attribute6, "
                          +"loc.is_active as is_active, "
                          +"loc.attribute20 as attribute20, "
                          +"loc.city as city, "
                          +"loc.attribute2 as attribute2, "
                          +"loc.attribute3 as attribute3, "
                          +"loc.attribute4 as attribute4 "
                           +"from location@otmoldprod loc where loc.attribute5 <> '交通港' and loc.attribute5 is not null";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  var selectGroupCitySql = "select loc.city from location@otmoldprod loc where loc.attribute5 <> '交通港' and loc.attribute5 is not null group by loc.city";
  logmsg("=========selectGroupCitySql=========" + selectGroupCitySql)
  var selectGroupCityDatas = $.queryService.jdbcTemplate.queryForList(selectGroupCitySql);

  var checkCityDataMap = common.hashMap();
  var checkServDataMap = common.hashMap();

  //预处理处理城市信息
  for (var i = 0; i < selectGroupCityDatas.length; i++) {
    var city = selectGroupCityDatas[i].city;
    if (!common.isNullOrEmpty(city)) {
      if (!checkCityDataMap.get(city)) {
        var cityChceckData = $.queryService.select("md_location").like("name",city).eq("type","division").eq("division_type","city").findAll();
        if (!common.isNullOrEmpty(cityChceckData) && cityChceckData.length > 0) {
          var map = common.hashMap();
          map.put("city", cityChceckData[0].name);
          map.put("city_code", cityChceckData[0].code);
          map.put("province", cityChceckData[0].province);
          map.put("province_code", cityChceckData[0].province_code);
          map.put("country", cityChceckData[0].country);
          map.put("country_code", cityChceckData[0].country_code);
          map.put("postal_code", cityChceckData[0].postal_code);
          checkCityDataMap.put(city, map);
        }else {
          checkCityDataMap.put(city, "noCityDivisionData");
        }
      }
    }
  }

  //检查是否有同名运输点
  var locXidList = common.arrayList();
  var sameMdLoc = common.arrayList();
  var checkSameLocMap = common.hashMap();
  for (var i = 0; i < selectDatas.length; i++) {
    if (locXidList.length <= 1999) {
      locXidList.add(selectDatas[i].location_xid);
    }else {
      var sameMdLoc1 = $.queryService.select("md_location").in("name",locXidList).findAll();
      sameMdLoc.addAll(sameMdLoc1);
      sameMdLoc1.clear()
      locXidList.clear()
      locXidList.add(selectDatas[i].location_xid);
    }

    if (i == selectDatas.length - 1) {
      var sameMdLoc1 = $.queryService.select("md_location").in("name",locXidList).findAll();
      sameMdLoc.addAll(sameMdLoc1);
      sameMdLoc1.clear()
      locXidList.clear()
    }
  }
  for (var i = 0; i < sameMdLoc.length; i++) {
    checkSameLocMap.put(sameMdLoc[i].name, sameMdLoc[i]);
  }

  var mdLocationInsertList = common.arrayList();
  var mdContactInsertList = common.arrayList();
  var mdContactInsertMap = common.hashMap();
  for (var i = 0; i < selectDatas.length; i++) {
    //检查数据是否已存在
    // var mdLocationDataCheck = $.queryService.select("md_location").eq("name",selectDatas[i].location_xid).findAll();
    var mdLocationDataCheck = checkSameLocMap.get(selectDatas[i].location_xid);
    if (common.isNullOrEmpty(mdLocationDataCheck)) {
      // logmsg("===============mdLocationDataCheck===============" + selectDatas[i].location_xid)
      //无数据，则处理
      var mdLocationInsertMap = common.hashMap();
      mdLocationInsertMap.put("code", selectDatas[i].location_gid);
      mdLocationInsertMap.put("name", selectDatas[i].location_xid);
      mdLocationInsertMap.put("full_name", selectDatas[i].location_name);
      mdLocationInsertMap.put("zone", selectDatas[i].zone1);
      mdLocationInsertMap.put("time_zone", selectDatas[i].time_zone_gid);
      mdLocationInsertMap.put("description", selectDatas[i].description);
      mdLocationInsertMap.put("old_location_type", selectDatas[i].attribute5);
      mdLocationInsertMap.put("english_name", selectDatas[i].attribute6);
      mdLocationInsertMap.put("is_active", (common.isNullOrEmpty(selectDatas[i].is_active) ? '0' : (selectDatas[i].is_active == 'Y' ? '1' : '0')));
      mdLocationInsertMap.put("type", "transportation");
      mdLocationInsertMap.put("srm_status","I");

      //参与者基础数据处理
      if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
        if (!checkServDataMap.get(selectDatas[i].attribute20)) {
          var mdPartyCheckData = $.queryService.select("md_party").eq("refer_id",selectDatas[i].attribute20).findAll();
          if (!common.isNullOrEmpty(mdPartyCheckData) && mdPartyCheckData.length > 0) {
            var map = common.hashMap();
            map.put("party_id",mdPartyCheckData[0].id);
            map.put("party_name",mdPartyCheckData[0].name);
            map.put("party_code",mdPartyCheckData[0].code);
            checkServDataMap.put(selectDatas[i].attribute20, map)
          }else {
            checkServDataMap.put(selectDatas[i].attribute20, "noServData")
          }
        }

        if (!(checkServDataMap.get(selectDatas[i].attribute20) == 'noServData')) {
          mdLocationInsertMap.put("party_id",checkServDataMap.get(selectDatas[i].attribute20).party_id);
          mdLocationInsertMap.put("party_name",checkServDataMap.get(selectDatas[i].attribute20).party_name);
          mdLocationInsertMap.put("party_code",checkServDataMap.get(selectDatas[i].attribute20).party_code);
          mdLocationInsertMap.put("is_party_default","1");
        }
      }

      //行政区基础数据处理
      if (!common.isNullOrEmpty(selectDatas[i].city)) {
        if (!(checkCityDataMap.get(selectDatas[i].city) == 'noCityDivisionData')) {
          mdLocationInsertMap.put("city", checkCityDataMap.get(selectDatas[i].city).city);
          mdLocationInsertMap.put("city_code", checkCityDataMap.get(selectDatas[i].city).city_code);
          mdLocationInsertMap.put("province", checkCityDataMap.get(selectDatas[i].city).province);
          mdLocationInsertMap.put("province_code", checkCityDataMap.get(selectDatas[i].city).province_code);
          mdLocationInsertMap.put("country", checkCityDataMap.get(selectDatas[i].city).country);
          mdLocationInsertMap.put("country_code", checkCityDataMap.get(selectDatas[i].city).country_code);
          mdLocationInsertMap.put("postal_code", checkCityDataMap.get(selectDatas[i].city).postal_code);
        }
      }

      //联系人信息处理
      if (!common.isNullOrEmpty(selectDatas[i].attribute2) || !common.isNullOrEmpty(selectDatas[i].attribute3) || !common.isNullOrEmpty(selectDatas[i].attribute4)) {
        var mdContactMap = common.hashMap();
        mdContactMap.put("location_name",selectDatas[i].location_xid);
        mdContactMap.put("location_code",selectDatas[i].location_gid);
        mdContactMap.put("name",selectDatas[i].attribute2);
        mdContactMap.put("phone",selectDatas[i].attribute3);
        mdContactMap.put("email",selectDatas[i].attribute4);
        mdContactMap.put("type","location_contact");
        mdContactMap.put("data_source","TMS4");
        mdContactInsertMap.put(selectDatas[i].location_gid, mdContactMap)
      }

      mdLocationInsertMap.put("data_source","TMS4");
      mdLocationInsertList.add(mdLocationInsertMap);
    }else {
      //有数据，则处理联系人信息
      if (!common.isNullOrEmpty(selectDatas[i].attribute2) || !common.isNullOrEmpty(selectDatas[i].attribute3) || !common.isNullOrEmpty(selectDatas[i].attribute4)) {
        if (!common.isNullOrEmpty(mdLocationDataCheck.id)) {
          var mdContactMap = common.hashMap();
          mdContactMap.put("location_id",mdLocationDataCheck.id);
          mdContactMap.put("location_name",mdLocationDataCheck.name);
          mdContactMap.put("location_code",mdLocationDataCheck.code);
          mdContactMap.put("name",selectDatas[i].attribute2);
          mdContactMap.put("phone",selectDatas[i].attribute3);
          mdContactMap.put("email",selectDatas[i].attribute4);
          mdContactMap.put("type","location_contact");
          mdContactMap.put("data_source","TMS4");
          mdContactInsertList.add(mdContactMap)
        }
      }
    }
  }

  //运输地点表插入
  $.queryService.batchInsert("md_location",mdLocationInsertList);

  logmsg("===============插表结束===============")
  //联系人处理
  logmsg("===============联系人处理-开始===============")
  for(var key in mdContactInsertMap){
    for (var i = 0; i < mdLocationInsertList.length; i++) {
      if(mdLocationInsertList[i].code == key){
        if (!common.isNullOrEmpty(mdLocationInsertList[i].id)) {
          mdContactInsertMap.get(key).put("location_id",mdLocationInsertList[i].id)
          mdContactInsertList.add(mdContactInsertMap.get(key))
        }
      }
    }
  }
  logmsg("===============联系人处理-结束===============")
  //联系人插入
  logmsg("===============联系人插表-开始===============")
  if (mdContactInsertList.length > 0) {
    $.queryService.batchInsert("md_contact",mdContactInsertList);
  }
  logmsg("===============联系人插表-结束===============")
  logmsg("===============getLocationFrom4Datas===============end============")
}

//获取四期交通港信息进五期
tasks.getLocationPortFrom4Datas = function($, taskContext, args){
  logmsg("===============getLocationPortFrom4Datas==============start===========")

  var selectSql = "select loc.location_gid as location_gid, "
                          +"loc.location_xid as location_xid, "
                          +"loc.location_name as location_name, "
                          +"loc.zone1 as zone1, "
                          +"loc.time_zone_gid as time_zone_gid, "
                          +"loc.description as description, "
                          +"loc.attribute5 as attribute5, "
                          +"loc.attribute6 as attribute6, "
                          +"loc.is_active as is_active, "
                          +"loc.attribute20 as attribute20, "
                          +"loc.city as city, "
                          +"loc.attribute2 as attribute2, "
                          +"loc.attribute3 as attribute3, "
                          +"loc.attribute4 as attribute4 "
                            +"from location@otmoldprod loc "
                          +"where loc.attribute5 = '交通港' "
                            +"and loc.location_name not in "
                                  +"(select port.original_name "
                                    +"from tri_md_location port "
                                  +"where port.type = 'port' and port.original_name is not null)";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  var selectGroupCitySql = "select loc.city from location@otmoldprod loc where loc.attribute5 = '交通港' group by loc.city";
  logmsg("=========selectGroupCitySql=========" + selectGroupCitySql)
  var selectGroupCityDatas = $.queryService.jdbcTemplate.queryForList(selectGroupCitySql);

  var checkCityDataMap = common.hashMap();
  var checkServDataMap = common.hashMap();

  //预处理处理城市信息
  for (var i = 0; i < selectGroupCityDatas.length; i++) {
    var city = selectGroupCityDatas[i].city;
    if (!common.isNullOrEmpty(city)) {
      if (!checkCityDataMap.get(city)) {
        var cityChceckData = $.queryService.select("md_location").like("name",city).eq("type","division").eq("division_type","city").findAll();
        if (!common.isNullOrEmpty(cityChceckData) && cityChceckData.length > 0) {
          var map = common.hashMap();
          map.put("city", cityChceckData[0].name);
          map.put("city_code", cityChceckData[0].code);
          map.put("province", cityChceckData[0].province);
          map.put("province_code", cityChceckData[0].province_code);
          map.put("country", cityChceckData[0].country);
          map.put("country_code", cityChceckData[0].country_code);
          map.put("postal_code", cityChceckData[0].postal_code);
          checkCityDataMap.put(city, map);
        }else {
          checkCityDataMap.put(city, "noCityDivisionData");
        }
      }
    }
  }

  //检查是否有同名运输点
  var locXidList = common.arrayList();
  var sameMdLoc = common.arrayList();
  var checkSameLocMap = common.hashMap();
  for (var i = 0; i < selectDatas.length; i++) {
    if (locXidList.length <= 1999) {
      locXidList.add(selectDatas[i].location_xid);
    }else {
      var sameMdLoc1 = $.queryService.select("md_location").in("name",locXidList).findAll();
      sameMdLoc.addAll(sameMdLoc1);
      sameMdLoc1.clear()
      locXidList.clear()
      locXidList.add(selectDatas[i].location_xid);
    }

    if (i == selectDatas.length - 1) {
      var sameMdLoc1 = $.queryService.select("md_location").in("name",locXidList).findAll();
      sameMdLoc.addAll(sameMdLoc1);
      sameMdLoc1.clear()
      locXidList.clear()
    }
  }
  for (var i = 0; i < sameMdLoc.length; i++) {
    checkSameLocMap.put(sameMdLoc[i].name, sameMdLoc[i]);
  }

  var mdLocationInsertList = common.arrayList();
  var mdContactInsertList = common.arrayList();
  var mdContactInsertMap = common.hashMap();
  for (var i = 0; i < selectDatas.length; i++) {
    //检查数据是否已存在
    // var mdLocationDataCheck = $.queryService.select("md_location").eq("name",selectDatas[i].location_xid).findAll();
    var mdLocationDataCheck = checkSameLocMap.get(selectDatas[i].location_xid);
    if (common.isNullOrEmpty(mdLocationDataCheck)) {
      // logmsg("===============mdLocationDataCheck===============" + selectDatas[i].location_xid)
      //无数据，则处理
      var mdLocationInsertMap = common.hashMap();
      mdLocationInsertMap.put("code", selectDatas[i].location_gid);
      mdLocationInsertMap.put("name", selectDatas[i].location_xid);
      mdLocationInsertMap.put("full_name", selectDatas[i].location_name);
      mdLocationInsertMap.put("zone", selectDatas[i].zone1);
      mdLocationInsertMap.put("time_zone", selectDatas[i].time_zone_gid);
      mdLocationInsertMap.put("description", selectDatas[i].description);
      mdLocationInsertMap.put("old_location_type", selectDatas[i].attribute5);
      mdLocationInsertMap.put("english_name", selectDatas[i].attribute6);
      mdLocationInsertMap.put("is_active", (common.isNullOrEmpty(selectDatas[i].is_active) ? '0' : (selectDatas[i].is_active == 'Y' ? '1' : '0')));
      mdLocationInsertMap.put("type", "port");
      mdLocationInsertMap.put("srm_status","I");

      //参与者基础数据处理
      if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
        if (!checkServDataMap.get(selectDatas[i].attribute20)) {
          var mdPartyCheckData = $.queryService.select("md_party").eq("refer_id",selectDatas[i].attribute20).findAll();
          if (!common.isNullOrEmpty(mdPartyCheckData) && mdPartyCheckData.length > 0) {
            var map = common.hashMap();
            map.put("party_id",mdPartyCheckData[0].id);
            map.put("party_name",mdPartyCheckData[0].name);
            map.put("party_code",mdPartyCheckData[0].code);
            checkServDataMap.put(selectDatas[i].attribute20, map)
          }else {
            checkServDataMap.put(selectDatas[i].attribute20, "noServData")
          }
        }

        if (!(checkServDataMap.get(selectDatas[i].attribute20) == 'noServData')) {
          mdLocationInsertMap.put("party_id",checkServDataMap.get(selectDatas[i].attribute20).party_id);
          mdLocationInsertMap.put("party_name",checkServDataMap.get(selectDatas[i].attribute20).party_name);
          mdLocationInsertMap.put("party_code",checkServDataMap.get(selectDatas[i].attribute20).party_code);
          mdLocationInsertMap.put("is_party_default","1");
        }
      }

      //行政区基础数据处理
      if (!common.isNullOrEmpty(selectDatas[i].city)) {
        if (!(checkCityDataMap.get(selectDatas[i].city) == 'noCityDivisionData')) {
          mdLocationInsertMap.put("city", checkCityDataMap.get(selectDatas[i].city).city);
          mdLocationInsertMap.put("city_code", checkCityDataMap.get(selectDatas[i].city).city_code);
          mdLocationInsertMap.put("province", checkCityDataMap.get(selectDatas[i].city).province);
          mdLocationInsertMap.put("province_code", checkCityDataMap.get(selectDatas[i].city).province_code);
          mdLocationInsertMap.put("country", checkCityDataMap.get(selectDatas[i].city).country);
          mdLocationInsertMap.put("country_code", checkCityDataMap.get(selectDatas[i].city).country_code);
          mdLocationInsertMap.put("postal_code", checkCityDataMap.get(selectDatas[i].city).postal_code);
        }
      }

      //联系人信息处理
      if (!common.isNullOrEmpty(selectDatas[i].attribute2) || !common.isNullOrEmpty(selectDatas[i].attribute3) || !common.isNullOrEmpty(selectDatas[i].attribute4)) {
        var mdContactMap = common.hashMap();
        mdContactMap.put("location_name",selectDatas[i].location_xid);
        mdContactMap.put("location_code",selectDatas[i].location_gid);
        mdContactMap.put("name",selectDatas[i].attribute2);
        mdContactMap.put("phone",selectDatas[i].attribute3);
        mdContactMap.put("email",selectDatas[i].attribute4);
        mdContactMap.put("type","location_contact");
        mdContactMap.put("data_source","TMS4");
        mdContactInsertMap.put(selectDatas[i].location_gid, mdContactMap)
      }

      mdLocationInsertMap.put("data_source","TMS4");
      mdLocationInsertList.add(mdLocationInsertMap);
    }else {
      //有数据，则处理联系人信息
      if (!common.isNullOrEmpty(selectDatas[i].attribute2) || !common.isNullOrEmpty(selectDatas[i].attribute3) || !common.isNullOrEmpty(selectDatas[i].attribute4)) {
        if (!common.isNullOrEmpty(mdLocationDataCheck.id)) {
          var mdContactMap = common.hashMap();
          mdContactMap.put("location_id",mdLocationDataCheck.id);
          mdContactMap.put("location_name",mdLocationDataCheck.name);
          mdContactMap.put("location_code",mdLocationDataCheck.code);
          mdContactMap.put("name",selectDatas[i].attribute2);
          mdContactMap.put("phone",selectDatas[i].attribute3);
          mdContactMap.put("email",selectDatas[i].attribute4);
          mdContactMap.put("type","location_contact");
          mdContactMap.put("data_source","TMS4");
          mdContactInsertList.add(mdContactMap)
        }
      }
    }
  }

  //运输地点表插入
  $.queryService.batchInsert("md_location",mdLocationInsertList);

  logmsg("===============插表结束===============")
  //联系人处理
  logmsg("===============联系人处理-开始===============")
  for(var key in mdContactInsertMap){
    for (var i = 0; i < mdLocationInsertList.length; i++) {
      if(mdLocationInsertList[i].code == key){
        if (!common.isNullOrEmpty(mdLocationInsertList[i].id)) {
          mdContactInsertMap.get(key).put("location_id",mdLocationInsertList[i].id)
          mdContactInsertList.add(mdContactInsertMap.get(key))
        }
      }
    }
  }
  logmsg("===============联系人处理-结束===============")
  //联系人插入
  logmsg("===============联系人插表-开始===============")
  if (mdContactInsertList.length > 0) {
    $.queryService.batchInsert("md_contact",mdContactInsertList);
  }
  logmsg("===============联系人插表-结束===============")
  logmsg("===============getLocationPortFrom4Datas===============end============")
}

//四期承运商联系人信息同步
tasks.getLocationPartyContactFrom4Datas = function($, taskContext, args){
  logmsg("===============getLocationPartyContactFrom4Datas==============start===========")
  var selectSql = "select loc.location_gid as location_gid, "
                          +"loc.location_xid as location_xid, "
                          +"loc.location_name as location_name, "
                          +"loc.zone1 as zone1, "
                          +"loc.time_zone_gid as time_zone_gid, "
                          +"loc.description as description, "
                          +"loc.attribute5 as attribute5, "
                          +"loc.attribute6 as attribute6, "
                          +"loc.is_active as is_active, "
                          +"loc.attribute20 as attribute20, "
                          +"loc.city as city, "
                          +"loc.attribute2 as attribute2, "
                          +"loc.attribute3 as attribute3, "
                          +"loc.attribute4 as attribute4, "
                          +"party.id as party_id, "
                          +"party.name as party_name, "
                          +"party.code as party_code "
                           +"from location@otmoldprod loc "
                           +"left join tri_md_party party "
                           +"on party.refer_id = loc.attribute20 and party.type in ('carrier', 'supplier')"
                           +" where loc.attribute5 in ('承运商', '产品供应商') and loc.attribute5 is not null";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  var mdPartyContactInsertList = common.arrayList();//承运商联系人同步
  for (var i = 0; i < selectDatas.length; i++) {

    //有数据，则处理参与者联系人信息
    if (!common.isNullOrEmpty(selectDatas[i].attribute2) || !common.isNullOrEmpty(selectDatas[i].attribute3) || !common.isNullOrEmpty(selectDatas[i].attribute4)) {
      if (!common.isNullOrEmpty(selectDatas[i].party_id)) {
        var mdPartyContactMap = common.hashMap();
        mdPartyContactMap.put("party_id",selectDatas[i].party_id);
        mdPartyContactMap.put("party_name",selectDatas[i].party_name);
        mdPartyContactMap.put("party_code",selectDatas[i].party_code);
        mdPartyContactMap.put("name",selectDatas[i].attribute2);
        mdPartyContactMap.put("phone",selectDatas[i].attribute3);
        mdPartyContactMap.put("email",selectDatas[i].attribute4);
        mdPartyContactMap.put("type","party_contact");
        mdPartyContactMap.put("data_source","TMS4");
        mdPartyContactInsertList.add(mdPartyContactMap)
      }
    }

  }

  if (mdPartyContactInsertList.length > 0) {
    $.queryService.batchInsert("md_contact",mdPartyContactInsertList);
  }
  logmsg("===============getLocationPartyContactFrom4Datas===============end============")
}
