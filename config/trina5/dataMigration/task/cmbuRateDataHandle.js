function logmsg(msg) {
    common.getLogger("**********cmbuRateDataHandle.js**********").info(msg);
}


//从中间表获取组件陆运费率头
tasks.getCmbuInlandRate4DatasFromMiddle = function($, taskContext, args){
  logmsg("===============getCmbuInlandRate4DatasFromMiddle==============start===========")
  //所有承运商
  var selectGroupServSql = "select loc.attribute20 from tri_cmbu_inland_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  //所有点到点的始发地目的地地点
  var selectGroupSourceAndDestLocSql = "select * from (select REGEXP_REPLACE(rate.source_location_gid,'TRINA.','', 1, 1) as loc_xid from tri_cmbu_inland_rate_middle rate where rate.source_geo_hierarchy_gid = 'LOCATION' group by REGEXP_REPLACE(rate.source_location_gid,'TRINA.','', 1, 1) UNION select REGEXP_REPLACE(rate.dest_location_gid,'TRINA.','', 1, 1) as loc_xid from tri_cmbu_inland_rate_middle rate where rate.dest_geo_hierarchy_gid = 'LOCATION' group by REGEXP_REPLACE(rate.dest_location_gid,'TRINA.','', 1, 1)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  // //所有城市到城市的始发城市目的城市数据
  // var selectGroupSourceAndDestCitySql = "select * from (select rate.source_city as loc_city from tri_cmbu_inland_rate_middle rate where rate.source_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.source_city UNION select rate.dest_city as loc_city from tri_cmbu_inland_rate_middle rate where rate.dest_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.dest_city) order by loc_city desc";
  // logmsg("=========selectGroupSourceAndDestCitySql=========" + selectGroupSourceAndDestCitySql)
  // var selectGroupSourceAndDestCityDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestCitySql);

  var checkLocDataMap = common.hashMap();
  // var checkCityDataMap = common.hashMap();
  var checkServDataMap = common.hashMap();

  //承运商数据预处理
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

  //地址数据预处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    if (!common.isNullOrEmpty(selectGroupSourceAndDestLocDatas[i].loc_xid)) {
      locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
    }
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  // //城市数据预处理
  // var cityNameList = common.arrayList();
  // for (var i = 0; i < selectGroupSourceAndDestCityDatas.length; i++) {
  //   if (!common.isNullOrEmpty(selectGroupSourceAndDestCityDatas[i].loc_city)) {
  //     cityNameList.add(selectGroupSourceAndDestCityDatas[i].loc_city);
  //   }
  // }
  // checkCityDataMap = common.getMdLocationCityDataFrom4Sys($, cityNameList);

  //分批处理
  var flag = true;
  while (flag) {
    var selectSql = "select rate.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name, loc.attribute20 as loc_erp_id from tri_cmbu_inland_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = rate.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = rate.dest_location_gid where rate.handle_status is null and rownum <= 20000";
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("===========selectDatas.length============" + selectDatas.length);

    if (selectDatas.length > 0) {
      var mdBasicRateInsertList = common.arrayList();
      var errorList = common.arrayList();
      var successList = common.arrayList();
      for (var i = 0; i < selectDatas.length; i++) {
        var mdBasicRateInsertMap = common.hashMap();

        //承运商数据检查
        if (!common.isNullOrEmpty(selectDatas[i].loc_erp_id)) {
          if (!checkServDataMap.get(selectDatas[i].loc_erp_id)) {
            selectDatas[i].put("handle_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_erp_id +"]")
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }else {
            mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier_id);
            mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier);
            mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier_code);
          }
        }

        //始发地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].source_geo_hierarchy_gid)) {
          if (selectDatas[i].source_geo_hierarchy_gid == 'LOCATION') {
            //运输点类型
            if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
              selectDatas[i].put("handle_msg", "始发地运输点无数据：["+ selectDatas[i].source_name +"]");
              selectDatas[i].put("handle_status", "E");
              var errorMap = selectDatas[i]
              errorMap.remove("source_name");
              errorMap.remove("dest_name");
              errorMap.remove("loc_erp_id");
              errorList.add(errorMap);
              continue;
            }else {
              mdBasicRateInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
              mdBasicRateInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
              mdBasicRateInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
              mdBasicRateInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
              mdBasicRateInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
            }
          }else if (selectDatas[i].source_geo_hierarchy_gid == 'CITY/COUNTRY') {
            //城市类型-直接赋值原数据
            mdBasicRateInsertMap.put("source_location_city", selectDatas[i].source_city);
            // if (!checkCityDataMap.get(selectDatas[i].source_city) || checkCityDataMap.get(selectDatas[i].source_city) == 'noMdLocData') {
            //   selectDatas[i].put("handle_msg", "始发地城市无数据：["+ selectDatas[i].source_city +"]");
            //   selectDatas[i].put("handle_status", "E");
            //   errorList.add(selectDatas[i]);
            //   continue;
            // }else {
            //   mdBasicRateInsertMap.put("source_location_id", checkCityDataMap.get(selectDatas[i].source_city).md_location_id);
            //   mdBasicRateInsertMap.put("source_location_name", checkCityDataMap.get(selectDatas[i].source_city).md_location_name);
            //   mdBasicRateInsertMap.put("source_location_city", checkCityDataMap.get(selectDatas[i].source_city).md_location_city);
            //   mdBasicRateInsertMap.put("source_location_district", checkCityDataMap.get(selectDatas[i].source_city).md_location_district);
            //   mdBasicRateInsertMap.put("source_location_country", checkCityDataMap.get(selectDatas[i].source_city).md_location_country);
            // }
          }else {
            //其他类型
            selectDatas[i].put("handle_msg", "始发地/城市类型出错：["+ selectDatas[i].source_geo_hierarchy_gid +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }
        }else {
          selectDatas[i].put("handle_msg", "始发地/城市类型出错：["+ selectDatas[i].source_geo_hierarchy_gid +"]");
          selectDatas[i].put("handle_status", "E");
          var errorMap = selectDatas[i]
          errorMap.remove("source_name");
          errorMap.remove("dest_name");
          errorMap.remove("loc_erp_id");
          errorList.add(errorMap);
          continue;
        }

        //目的地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].dest_geo_hierarchy_gid)) {
          if (selectDatas[i].dest_geo_hierarchy_gid == 'LOCATION') {
            //运输点类型
            if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
              selectDatas[i].put("handle_msg", "目的地运输点无数据：["+ selectDatas[i].dest_name +"]");
              selectDatas[i].put("handle_status", "E");
              var errorMap = selectDatas[i]
              errorMap.remove("source_name");
              errorMap.remove("dest_name");
              errorMap.remove("loc_erp_id");
              errorList.add(errorMap);
              continue;
            }else {
              mdBasicRateInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
              mdBasicRateInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
              mdBasicRateInsertMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
              mdBasicRateInsertMap.put("dest_location_district", checkLocDataMap.get(selectDatas[i].dest_name).md_location_district);
              mdBasicRateInsertMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
            }
          }else if (selectDatas[i].dest_geo_hierarchy_gid == 'CITY/COUNTRY') {
            //城市类型-直接赋值原数据
            mdBasicRateInsertMap.put("dest_location_city", selectDatas[i].dest_city);
            // if (!checkCityDataMap.get(selectDatas[i].dest_city) || checkCityDataMap.get(selectDatas[i].dest_city) == 'noMdLocData') {
            //   selectDatas[i].put("handle_msg", "目的地城市无数据：["+ selectDatas[i].dest_city +"]");
            //   selectDatas[i].put("handle_status", "E");
            //   errorList.add(selectDatas[i]);
            //   continue;
            // }else {
            //   mdBasicRateInsertMap.put("dest_location_id", checkCityDataMap.get(selectDatas[i].dest_city).md_location_id);
            //   mdBasicRateInsertMap.put("dest_location_name", checkCityDataMap.get(selectDatas[i].dest_city).md_location_name);
            //   mdBasicRateInsertMap.put("dest_location_city", checkCityDataMap.get(selectDatas[i].dest_city).md_location_city);
            //   mdBasicRateInsertMap.put("dest_location_district", checkCityDataMap.get(selectDatas[i].dest_city).md_location_district);
            //   mdBasicRateInsertMap.put("dest_location_country", checkCityDataMap.get(selectDatas[i].dest_city).md_location_country);
            // }
          }else {
            //其他类型
            selectDatas[i].put("handle_msg", "目的地/城市类型出错：["+ selectDatas[i].dest_geo_hierarchy_gid +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }
        }else {
          selectDatas[i].put("handle_msg", "目的地/城市类型出错：["+ selectDatas[i].dest_geo_hierarchy_gid +"]");
          selectDatas[i].put("handle_status", "E");
          var errorMap = selectDatas[i]
          errorMap.remove("source_name");
          errorMap.remove("dest_name");
          errorMap.remove("loc_erp_id");
          errorList.add(errorMap);
          continue;
        }

        mdBasicRateInsertMap.put("rate_mark", selectDatas[i].rate_geo_gid);//标识
        mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//标号
        mdBasicRateInsertMap.put("rate_status", ((selectDatas[i].is_active == 'Y') ? "1" : '0'));//激活状态
        mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
        mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期
        // mdBasicRateInsertMap.put("4m2_flat", selectDatas[i].get("4m2_flat"));//4M2平板
        // mdBasicRateInsertMap.put("6m8_flat", selectDatas[i].get("6m8_flat"));//6M8平板
        // mdBasicRateInsertMap.put("9m6_flat", selectDatas[i].get("9m6_flat"));//9M6平板
        // mdBasicRateInsertMap.put("13m_flat", selectDatas[i].get("13m_flat"));//13M平板
        // mdBasicRateInsertMap.put("13m75_flat", selectDatas[i].get("13m75_flat"));//13M75平板
        // mdBasicRateInsertMap.put("17m5_flat", selectDatas[i].get("17m5_flat"));//17M5平板
        // mdBasicRateInsertMap.put("4m2_box", selectDatas[i].get("4m2_box"));//4M2厢车
        // mdBasicRateInsertMap.put("6m8_box", selectDatas[i].get("6m8_box"));//6M8厢车
        // mdBasicRateInsertMap.put("9m6_box", selectDatas[i].get("9m6_box"));//9M6厢车
        // mdBasicRateInsertMap.put("13m_box", selectDatas[i].get("13m_box"));//13M厢车
        // mdBasicRateInsertMap.put("16m5_box", selectDatas[i].get("16m5_box"));//16M5厢车
        // mdBasicRateInsertMap.put("17m5_box", selectDatas[i].get("17m5_box"));//17M5厢车
        // mdBasicRateInsertMap.put("6m8_wing", selectDatas[i].get("6m8_wing"));//6M8飞翼
        // mdBasicRateInsertMap.put("9m6_wing", selectDatas[i].get("9m6_wing"));//9M6飞翼
        // mdBasicRateInsertMap.put("13m_wing", selectDatas[i].get("13m_wing"));//13M飞翼
        // mdBasicRateInsertMap.put("16m5_wing", selectDatas[i].get("16m5_wing"));//16M5飞翼
        // mdBasicRateInsertMap.put("17m5_wing", selectDatas[i].get("17m5_wing"));//17M5飞翼
        // mdBasicRateInsertMap.put("stowage", selectDatas[i].lcl);//配载
        mdBasicRateInsertMap.put("is_high_speed", ((selectDatas[i].attribute17 == '高速') ? '1' : '0'));//是否高速
        mdBasicRateInsertMap.put("is_transit", '0');//是否中转
        // mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
        // mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
        // mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
        var quotation_form = '';
        var rate_type = ''
        if (selectDatas[i].attribute20 == '国内大表格点-点') {
          quotation_form = '';
          rate_type = '国内大表格点-点'
        }else if (selectDatas[i].attribute20 == '国内大表格城市-城市') {
          quotation_form = '';
          rate_type = '国内大表格城市-城市'
        }else if (selectDatas[i].attribute20 == '国内询价') {
          quotation_form = '物流询价';
          rate_type = ''
        }else if (selectDatas[i].attribute20 == '国内招标') {
          quotation_form = '物流招标';
          rate_type = ''
        }
        mdBasicRateInsertMap.put("rate_type", rate_type);//费率类型
        mdBasicRateInsertMap.put("quotation_form", quotation_form);//报价方式
        mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
        mdBasicRateInsertMap.put("execute_bu", "CMBU");//执行BU(事业部)
        mdBasicRateInsertMap.put("rate_name", "国内陆运费率");//费率大类
        mdBasicRateInsertMap.put("currency", "RMB");//币种
        mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
        mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date4);//创建日期
        mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date4);//更新日期
        mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user4.replace("TRINA","DEFAULT"));//创建用户
        mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user4) ? selectDatas[i].update_user4.replace("TRINA","DEFAULT") : null));//更新用户
        mdBasicRateInsertList.add(mdBasicRateInsertMap);

        selectDatas[i].put("handle_msg", "success");
        selectDatas[i].put("handle_status", "S");
        var successMap = selectDatas[i]
        successMap.remove("source_name");
        successMap.remove("dest_name");
        successMap.remove("loc_erp_id");
        successList.add(successMap);
      }

      // logmsg("===========错误未同步数据============" + errorList);
      $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList);

      logmsg("===========errorList.length============" + errorList.length);
      $.queryService.batchUpdate("cmbu_inland_rate_middle", errorList, "handle_msg", "handle_status");

      logmsg("===========successList.length============" + successList.length);
      $.queryService.batchUpdate("cmbu_inland_rate_middle", successList, "handle_msg", "handle_status");
    }else {
      flag = false;
    }
  }

  //更新时间
  var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+2/3,expiration_date=expiration_date+2/3 where rate_name = '国内陆运费率' and execute_bu = 'CMBU'"
  logmsg("===========updateDateSql============" + updateDateSql);
  $.queryService.jdbcTemplate.update(updateDateSql);
  logmsg("===============getCmbuInlandRate4DatasFromMiddle===============end============")
}

//从中间表获取组件拖车/港杂费率头
tasks.getCmbuOverSeaInlandRate4DatasFromMiddle = function($, taskContext, args){
  logmsg("===============getCmbuOverSeaInlandRate4DatasFromMiddle==============start===========")
  //所有承运商
  var selectGroupServSql = "select loc.attribute20 from tri_cmbu_oversea_inland_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  //所有点到点的始发地目的地地点
  var selectGroupSourceAndDestLocSql = "select * from (select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_cmbu_oversea_inland_middle rate left join location@otmoldprod loc on loc.location_gid = rate.source_location_gid where rate.source_geo_hierarchy_gid = 'LOCATION' group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_cmbu_oversea_inland_middle rate left join location@otmoldprod loc on loc.location_gid = rate.dest_location_gid where rate.dest_geo_hierarchy_gid = 'LOCATION' group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  // //所有城市到城市的始发城市目的城市数据
  // var selectGroupSourceAndDestCitySql = "select * from (select rate.source_city as loc_city from tri_cmbu_oversea_inland_middle rate where rate.source_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.source_city UNION select rate.dest_city as loc_city from tri_cmbu_oversea_inland_middle rate where rate.dest_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.dest_city) order by loc_city desc";
  // logmsg("=========selectGroupSourceAndDestCitySql=========" + selectGroupSourceAndDestCitySql)
  // var selectGroupSourceAndDestCityDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestCitySql);

  var checkLocDataMap = common.hashMap();
  // var checkCityDataMap = common.hashMap();
  var checkServDataMap = common.hashMap();

  //承运商数据预处理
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

  //地址数据预处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    if (!common.isNullOrEmpty(selectGroupSourceAndDestLocDatas[i].loc_xid)) {
      locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
    }
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  // //城市数据预处理
  // var cityNameList = common.arrayList();
  // for (var i = 0; i < selectGroupSourceAndDestCityDatas.length; i++) {
  //   if (!common.isNullOrEmpty(selectGroupSourceAndDestCityDatas[i].loc_city)) {
  //     cityNameList.add(selectGroupSourceAndDestCityDatas[i].loc_city);
  //   }
  // }
  // checkCityDataMap = common.getMdLocationCityDataFrom4Sys($, cityNameList);

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  //分批处理
  var flag = true;
  while (flag) {
    var selectSql = "select rate.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name, loc.attribute20 as loc_erp_id from tri_cmbu_oversea_inland_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = rate.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = rate.dest_location_gid where rate.handle_status is null and rownum <= 20000";
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("===========selectDatas.length============" + selectDatas.length);

    if (selectDatas.length > 0) {
      var mdBasicRateInsertList = common.arrayList();
      var mdBasicRateInsertList2 = common.arrayList();
      var errorList = common.arrayList();
      var successList = common.arrayList();
      for (var i = 0; i < selectDatas.length; i++) {
        var mdBasicRateInsertMap = common.hashMap();

        //承运商数据检查
        if (!common.isNullOrEmpty(selectDatas[i].loc_erp_id)) {
          if (!checkServDataMap.get(selectDatas[i].loc_erp_id)) {
            selectDatas[i].put("handle_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_erp_id +"]")
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }else {
            mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier_id);
            mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier);
            mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier_code);
          }
        }

        //始发地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].source_geo_hierarchy_gid)) {
          if (selectDatas[i].source_geo_hierarchy_gid == 'LOCATION') {
            //运输点类型
            if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
              selectDatas[i].put("handle_msg", "始发地运输点无数据：["+ selectDatas[i].source_name +"]");
              selectDatas[i].put("handle_status", "E");
              var errorMap = selectDatas[i]
              errorMap.remove("source_name");
              errorMap.remove("dest_name");
              errorMap.remove("loc_erp_id");
              errorList.add(errorMap);
              continue;
            }else {
              mdBasicRateInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
              mdBasicRateInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
              mdBasicRateInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
              mdBasicRateInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
              mdBasicRateInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
            }
          }else if (selectDatas[i].source_geo_hierarchy_gid == 'CITY/COUNTRY') {
            //城市类型-直接赋值原数据
            mdBasicRateInsertMap.put("source_location_city", selectDatas[i].source_city);
            // if (!checkCityDataMap.get(selectDatas[i].source_city) || checkCityDataMap.get(selectDatas[i].source_city) == 'noMdLocData') {
            //   selectDatas[i].put("handle_msg", "始发地城市无数据：["+ selectDatas[i].source_city +"]");
            //   selectDatas[i].put("handle_status", "E");
            //   errorList.add(selectDatas[i]);
            //   continue;
            // }else {
            //   mdBasicRateInsertMap.put("source_location_id", checkCityDataMap.get(selectDatas[i].source_city).md_location_id);
            //   mdBasicRateInsertMap.put("source_location_name", checkCityDataMap.get(selectDatas[i].source_city).md_location_name);
            //   mdBasicRateInsertMap.put("source_location_city", checkCityDataMap.get(selectDatas[i].source_city).md_location_city);
            //   mdBasicRateInsertMap.put("source_location_district", checkCityDataMap.get(selectDatas[i].source_city).md_location_district);
            //   mdBasicRateInsertMap.put("source_location_country", checkCityDataMap.get(selectDatas[i].source_city).md_location_country);
            // }
          }else {
            //其他类型
            selectDatas[i].put("handle_msg", "始发地/城市类型出错：["+ selectDatas[i].source_geo_hierarchy_gid +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }
        }else {
          selectDatas[i].put("handle_msg", "始发地/城市类型出错：["+ selectDatas[i].source_geo_hierarchy_gid +"]");
          selectDatas[i].put("handle_status", "E");
          var errorMap = selectDatas[i]
          errorMap.remove("source_name");
          errorMap.remove("dest_name");
          errorMap.remove("loc_erp_id");
          errorList.add(errorMap);
          continue;
        }

        //目的地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].dest_geo_hierarchy_gid)) {
          if (selectDatas[i].dest_geo_hierarchy_gid == 'LOCATION') {
            //运输点类型
            if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
              selectDatas[i].put("handle_msg", "目的地运输点无数据：["+ selectDatas[i].dest_name +"]");
              selectDatas[i].put("handle_status", "E");
              var errorMap = selectDatas[i]
              errorMap.remove("source_name");
              errorMap.remove("dest_name");
              errorMap.remove("loc_erp_id");
              errorList.add(errorMap);
              continue;
            }else {
              mdBasicRateInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
              mdBasicRateInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
              mdBasicRateInsertMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
              mdBasicRateInsertMap.put("dest_location_district", checkLocDataMap.get(selectDatas[i].dest_name).md_location_district);
              mdBasicRateInsertMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
              mdBasicRateInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
              mdBasicRateInsertMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
            }
          }else if (selectDatas[i].dest_geo_hierarchy_gid == 'CITY/COUNTRY') {
            //城市类型-直接赋值原数据
            mdBasicRateInsertMap.put("dest_location_city", selectDatas[i].dest_city);
            // if (!checkCityDataMap.get(selectDatas[i].dest_city) || checkCityDataMap.get(selectDatas[i].dest_city) == 'noMdLocData') {
            //   selectDatas[i].put("handle_msg", "目的地城市无数据：["+ selectDatas[i].dest_city +"]");
            //   selectDatas[i].put("handle_status", "E");
            //   errorList.add(selectDatas[i]);
            //   continue;
            // }else {
            //   mdBasicRateInsertMap.put("dest_location_id", checkCityDataMap.get(selectDatas[i].dest_city).md_location_id);
            //   mdBasicRateInsertMap.put("dest_location_name", checkCityDataMap.get(selectDatas[i].dest_city).md_location_name);
            //   mdBasicRateInsertMap.put("dest_location_city", checkCityDataMap.get(selectDatas[i].dest_city).md_location_city);
            //   mdBasicRateInsertMap.put("dest_location_district", checkCityDataMap.get(selectDatas[i].dest_city).md_location_district);
            //   mdBasicRateInsertMap.put("dest_location_country", checkCityDataMap.get(selectDatas[i].dest_city).md_location_country);
            // }
          }else {
            //其他类型
            selectDatas[i].put("handle_msg", "目的地/城市类型出错：["+ selectDatas[i].dest_geo_hierarchy_gid +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }
        }else {
          selectDatas[i].put("handle_msg", "目的地/城市类型出错：["+ selectDatas[i].dest_geo_hierarchy_gid +"]");
          selectDatas[i].put("handle_status", "E");
          var errorMap = selectDatas[i]
          errorMap.remove("source_name");
          errorMap.remove("dest_name");
          errorMap.remove("loc_erp_id");
          errorList.add(errorMap);
          continue;
        }

        //运输工具
        if (!common.isNullOrEmpty(selectDatas[i].attribute19)) {
          if (!equipmentDataMap.get(selectDatas[i].attribute19)) {
            selectDatas[i].put("handle_msg", "运输工具无数据：["+ selectDatas[i].attribute19 +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }else {
            mdBasicRateInsertMap.put("equipment_id", equipmentDataMap.get(selectDatas[i].attribute19));
            mdBasicRateInsertMap.put("equipment", selectDatas[i].attribute19);
          }
        }

        mdBasicRateInsertMap.put("rate_mark", selectDatas[i].rate_geo_gid);//标识
        mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//标号
        mdBasicRateInsertMap.put("rate_status", ((selectDatas[i].is_active == 'Y') ? "1" : '0'));//激活状态
        mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
        mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期
        // mdBasicRateInsertMap.put("4m2_flat", selectDatas[i].get("4m2_flat"));//4M2平板
        // mdBasicRateInsertMap.put("6m8_flat", selectDatas[i].get("6m8_flat"));//6M8平板
        // mdBasicRateInsertMap.put("9m6_flat", selectDatas[i].get("9m6_flat"));//9M6平板
        // mdBasicRateInsertMap.put("13m_flat", selectDatas[i].get("13m_flat"));//13M平板
        // mdBasicRateInsertMap.put("13m75_flat", selectDatas[i].get("13m75_flat"));//13M75平板
        // mdBasicRateInsertMap.put("17m5_flat", selectDatas[i].get("17m5_flat"));//17M5平板
        // mdBasicRateInsertMap.put("4m2_box", selectDatas[i].get("4m2_box"));//4M2厢车
        // mdBasicRateInsertMap.put("6m8_box", selectDatas[i].get("6m8_box"));//6M8厢车
        // mdBasicRateInsertMap.put("9m6_box", selectDatas[i].get("9m6_box"));//9M6厢车
        // mdBasicRateInsertMap.put("13m_box", selectDatas[i].get("13m_box"));//13M厢车
        // mdBasicRateInsertMap.put("16m5_box", selectDatas[i].get("16m5_box"));//16M5厢车
        // mdBasicRateInsertMap.put("17m5_box", selectDatas[i].get("17m5_box"));//17M5厢车
        // mdBasicRateInsertMap.put("6m8_wing", selectDatas[i].get("6m8_wing"));//6M8飞翼
        // mdBasicRateInsertMap.put("9m6_wing", selectDatas[i].get("9m6_wing"));//9M6飞翼
        // mdBasicRateInsertMap.put("13m_wing", selectDatas[i].get("13m_wing"));//13M飞翼
        // mdBasicRateInsertMap.put("16m5_wing", selectDatas[i].get("16m5_wing"));//16M5飞翼
        // mdBasicRateInsertMap.put("17m5_wing", selectDatas[i].get("17m5_wing"));//17M5飞翼
        // mdBasicRateInsertMap.put("stowage", selectDatas[i].lcl);//配载
        mdBasicRateInsertMap.put("is_high_speed", '0');//是否高速
        mdBasicRateInsertMap.put("is_transit", '0');//是否中转
        // mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
        // mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
        // mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
        var quotation_description = '';
        var rate_type = ''
        mdBasicRateInsertMap.put("rate_type", rate_type);//费率类型
        mdBasicRateInsertMap.put("quotation_description", quotation_description);//报价说明
        mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
        mdBasicRateInsertMap.put("execute_bu", "CMBU");//执行BU(事业部)
        mdBasicRateInsertMap.put("rate_name", "国际拖车费率");//费率大类
        mdBasicRateInsertMap.put("currency", ((selectDatas[i].currency_gid == 'CNY') ? "RMB" : selectDatas[i].currency_gid));//币种
        mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
        mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date4);//创建日期
        mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date4);//更新日期
        mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user4.replace("TRINA","DEFAULT"));//创建用户
        mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user4) ? selectDatas[i].update_user4.replace("TRINA","DEFAULT") : null));//更新用户
        mdBasicRateInsertList.add(mdBasicRateInsertMap);

        var mdBasicRateInsertMap2 = common.hashMap();
        for(var key in mdBasicRateInsertMap){
          mdBasicRateInsertMap2.put(key, mdBasicRateInsertMap.get(key))
        }
        mdBasicRateInsertMap2.put("rate_name", "国际起运港港杂费");//费率大类
        mdBasicRateInsertMap2.put("rate_mark", 'localCharge-' + mdBasicRateInsertMap.rate_mark);//费率大类
        mdBasicRateInsertList2.add(mdBasicRateInsertMap2);

        selectDatas[i].put("handle_msg", "success");
        selectDatas[i].put("handle_status", "S");
        var successMap = selectDatas[i]
        successMap.remove("source_name");
        successMap.remove("dest_name");
        successMap.remove("loc_erp_id");
        successList.add(successMap);
      }

      // logmsg("===========错误未同步数据============" + errorList);
      logmsg("===========mdBasicRateInsertList.length============" + mdBasicRateInsertList.length);
      logmsg("===========mdBasicRateInsertList2.length============" + mdBasicRateInsertList2.length);
      $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList);
      $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList2);

      logmsg("===========errorList.length============" + errorList.length);
      $.queryService.batchUpdate("cmbu_oversea_inland_middle", errorList, "handle_msg", "handle_status");

      logmsg("===========successList.length============" + successList.length);
      $.queryService.batchUpdate("cmbu_oversea_inland_middle", successList, "handle_msg", "handle_status");
    }else {
      flag = false;
    }
  }

  //更新时间
  var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+2/3,expiration_date=expiration_date+2/3 where rate_name = '国际拖车费率' and execute_bu = 'CMBU'"
  logmsg("===========updateDateSql============" + updateDateSql);
  $.queryService.jdbcTemplate.update(updateDateSql);

  var updateDateSql2 = "update tri_tm_basic_rate set effective_date=effective_date+2/3,expiration_date=expiration_date+2/3 where rate_name = '国际起运港港杂费' and execute_bu = 'CMBU'"
  logmsg("===========updateDateSql2============" + updateDateSql2);
  $.queryService.jdbcTemplate.update(updateDateSql2);
  logmsg("===============getCmbuOverSeaInlandRate4DatasFromMiddle===============end============")
}

//从中间表获取组件海运费率头
tasks.getCmbuOverSeaRate4DatasFromMiddle = function($, taskContext, args){
  logmsg("===============getCmbuOverSeaRate4DatasFromMiddle==============start===========")
  //所有承运商
  var selectGroupServSql = "select loc.attribute20 from tri_cmbu_oversea_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  //所有点到点的始发地目的地地点
  var selectGroupSourceAndDestLocSql = "select * from (select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_cmbu_oversea_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.source_location_gid where rate.source_geo_hierarchy_gid = 'LOCATION' group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_cmbu_oversea_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.dest_location_gid where rate.dest_geo_hierarchy_gid = 'LOCATION' group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  // //所有城市到城市的始发城市目的城市数据
  // var selectGroupSourceAndDestCitySql = "select * from (select rate.source_city as loc_city from tri_cmbu_oversea_rate_middle rate where rate.source_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.source_city UNION select rate.dest_city as loc_city from tri_cmbu_oversea_rate_middle rate where rate.dest_geo_hierarchy_gid = 'CITY/COUNTRY' group by rate.dest_city) order by loc_city desc";
  // logmsg("=========selectGroupSourceAndDestCitySql=========" + selectGroupSourceAndDestCitySql)
  // var selectGroupSourceAndDestCityDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestCitySql);

  var checkLocDataMap = common.hashMap();
  // var checkCityDataMap = common.hashMap();
  var checkServDataMap = common.hashMap();

  //承运商数据预处理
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

  //地址数据预处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    if (!common.isNullOrEmpty(selectGroupSourceAndDestLocDatas[i].loc_xid)) {
      locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
    }
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  // //城市数据预处理
  // var cityNameList = common.arrayList();
  // for (var i = 0; i < selectGroupSourceAndDestCityDatas.length; i++) {
  //   if (!common.isNullOrEmpty(selectGroupSourceAndDestCityDatas[i].loc_city)) {
  //     cityNameList.add(selectGroupSourceAndDestCityDatas[i].loc_city);
  //   }
  // }
  // checkCityDataMap = common.getMdLocationCityDataFrom4Sys($, cityNameList);

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  //分批处理
  var flag = true;
  while (flag) {
    var selectSql = "select rate.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name, loc.attribute20 as loc_erp_id from tri_cmbu_oversea_rate_middle rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = rate.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = rate.dest_location_gid where rate.handle_status is null and rownum <= 20000";
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("===========selectDatas.length============" + selectDatas.length);

    if (selectDatas.length > 0) {
      var mdBasicRateInsertList = common.arrayList();
      var errorList = common.arrayList();
      var successList = common.arrayList();
      for (var i = 0; i < selectDatas.length; i++) {
        var mdBasicRateInsertMap = common.hashMap();

        //承运商数据检查
        if (!common.isNullOrEmpty(selectDatas[i].loc_erp_id)) {
          if (!checkServDataMap.get(selectDatas[i].loc_erp_id)) {
            selectDatas[i].put("handle_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].loc_erp_id +"]")
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }else {
            mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier_id);
            mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier);
            mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].loc_erp_id).carrier_code);
          }
        }

        //始发地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].source_geo_hierarchy_gid)) {
          if (selectDatas[i].source_geo_hierarchy_gid == 'LOCATION') {
            //运输点类型
            if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
              selectDatas[i].put("handle_msg", "始发地运输点无数据：["+ selectDatas[i].source_name +"]");
              selectDatas[i].put("handle_status", "E");
              var errorMap = selectDatas[i]
              errorMap.remove("source_name");
              errorMap.remove("dest_name");
              errorMap.remove("loc_erp_id");
              errorList.add(errorMap);
              continue;
            }else {
              mdBasicRateInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
              mdBasicRateInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
              mdBasicRateInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
              mdBasicRateInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
              mdBasicRateInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
              mdBasicRateInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
              mdBasicRateInsertMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
            }
          }else if (selectDatas[i].source_geo_hierarchy_gid == 'CITY/COUNTRY') {
            //城市类型-直接赋值原数据
            mdBasicRateInsertMap.put("source_location_city", selectDatas[i].source_city);
            // if (!checkCityDataMap.get(selectDatas[i].source_city) || checkCityDataMap.get(selectDatas[i].source_city) == 'noMdLocData') {
            //   selectDatas[i].put("handle_msg", "始发地城市无数据：["+ selectDatas[i].source_city +"]");
            //   selectDatas[i].put("handle_status", "E");
            //   errorList.add(selectDatas[i]);
            //   continue;
            // }else {
            //   mdBasicRateInsertMap.put("source_location_id", checkCityDataMap.get(selectDatas[i].source_city).md_location_id);
            //   mdBasicRateInsertMap.put("source_location_name", checkCityDataMap.get(selectDatas[i].source_city).md_location_name);
            //   mdBasicRateInsertMap.put("source_location_city", checkCityDataMap.get(selectDatas[i].source_city).md_location_city);
            //   mdBasicRateInsertMap.put("source_location_district", checkCityDataMap.get(selectDatas[i].source_city).md_location_district);
            //   mdBasicRateInsertMap.put("source_location_country", checkCityDataMap.get(selectDatas[i].source_city).md_location_country);
            // }
          }else {
            //其他类型
            selectDatas[i].put("handle_msg", "始发地/城市类型出错：["+ selectDatas[i].source_geo_hierarchy_gid +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }
        }else {
          selectDatas[i].put("handle_msg", "始发地/城市类型出错：["+ selectDatas[i].source_geo_hierarchy_gid +"]");
          selectDatas[i].put("handle_status", "E");
          var errorMap = selectDatas[i]
          errorMap.remove("source_name");
          errorMap.remove("dest_name");
          errorMap.remove("loc_erp_id");
          errorList.add(errorMap);
          continue;
        }

        //目的地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].dest_geo_hierarchy_gid)) {
          if (selectDatas[i].dest_geo_hierarchy_gid == 'LOCATION') {
            //运输点类型
            if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
              selectDatas[i].put("handle_msg", "目的地运输点无数据：["+ selectDatas[i].dest_name +"]");
              selectDatas[i].put("handle_status", "E");
              var errorMap = selectDatas[i]
              errorMap.remove("source_name");
              errorMap.remove("dest_name");
              errorMap.remove("loc_erp_id");
              errorList.add(errorMap);
              continue;
            }else {
              mdBasicRateInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
              mdBasicRateInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
              mdBasicRateInsertMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
              mdBasicRateInsertMap.put("dest_location_district", checkLocDataMap.get(selectDatas[i].dest_name).md_location_district);
              mdBasicRateInsertMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
              mdBasicRateInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
              mdBasicRateInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
            }
          }else if (selectDatas[i].dest_geo_hierarchy_gid == 'CITY/COUNTRY') {
            //城市类型-直接赋值原数据
            mdBasicRateInsertMap.put("dest_location_city", selectDatas[i].dest_city);
            // if (!checkCityDataMap.get(selectDatas[i].dest_city) || checkCityDataMap.get(selectDatas[i].dest_city) == 'noMdLocData') {
            //   selectDatas[i].put("handle_msg", "目的地城市无数据：["+ selectDatas[i].dest_city +"]");
            //   selectDatas[i].put("handle_status", "E");
            //   errorList.add(selectDatas[i]);
            //   continue;
            // }else {
            //   mdBasicRateInsertMap.put("dest_location_id", checkCityDataMap.get(selectDatas[i].dest_city).md_location_id);
            //   mdBasicRateInsertMap.put("dest_location_name", checkCityDataMap.get(selectDatas[i].dest_city).md_location_name);
            //   mdBasicRateInsertMap.put("dest_location_city", checkCityDataMap.get(selectDatas[i].dest_city).md_location_city);
            //   mdBasicRateInsertMap.put("dest_location_district", checkCityDataMap.get(selectDatas[i].dest_city).md_location_district);
            //   mdBasicRateInsertMap.put("dest_location_country", checkCityDataMap.get(selectDatas[i].dest_city).md_location_country);
            // }
          }else {
            //其他类型
            selectDatas[i].put("handle_msg", "目的地/城市类型出错：["+ selectDatas[i].dest_geo_hierarchy_gid +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }
        }else {
          selectDatas[i].put("handle_msg", "目的地/城市类型出错：["+ selectDatas[i].dest_geo_hierarchy_gid +"]");
          selectDatas[i].put("handle_status", "E");
          var errorMap = selectDatas[i]
          errorMap.remove("source_name");
          errorMap.remove("dest_name");
          errorMap.remove("loc_erp_id");
          errorList.add(errorMap);
          continue;
        }

        //运输工具
        if (!common.isNullOrEmpty(selectDatas[i].attribute19)) {
          if (!equipmentDataMap.get(selectDatas[i].attribute19)) {
            selectDatas[i].put("handle_msg", "运输工具无数据：["+ selectDatas[i].attribute19 +"]");
            selectDatas[i].put("handle_status", "E");
            var errorMap = selectDatas[i]
            errorMap.remove("source_name");
            errorMap.remove("dest_name");
            errorMap.remove("loc_erp_id");
            errorList.add(errorMap);
            continue;
          }else {
            mdBasicRateInsertMap.put("equipment_id", equipmentDataMap.get(selectDatas[i].attribute19));
            mdBasicRateInsertMap.put("equipment", selectDatas[i].attribute19);
          }
        }

        mdBasicRateInsertMap.put("shipowner", selectDatas[i].attribute12);//船公司
        mdBasicRateInsertMap.put("rate_mark", selectDatas[i].rate_geo_gid);//标识
        mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//标号
        mdBasicRateInsertMap.put("rate_status", ((selectDatas[i].is_active == 'Y') ? "1" : '0'));//激活状态
        mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
        mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期

        var is_high_speed = "0";
        var is_transit = "0";
        if (selectDatas[i].attribute17 == '中转' || selectDatas[i].attribute17 == '是') {
          is_transit = '1';
        }
        mdBasicRateInsertMap.put("is_high_speed", is_high_speed);//是否高速
        mdBasicRateInsertMap.put("is_transit", is_transit);//是否中转
        var quotation_description = '';
        var rate_type = ''
        mdBasicRateInsertMap.put("rate_type", rate_type);//费率类型
        mdBasicRateInsertMap.put("quotation_description", quotation_description);//报价说明
        mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
        mdBasicRateInsertMap.put("execute_bu", "CMBU");//执行BU(事业部)
        mdBasicRateInsertMap.put("rate_name", "国际运费(海、陆、空)");//费率大类
        mdBasicRateInsertMap.put("currency", ((selectDatas[i].currency_gid == 'CNY') ? "RMB" : selectDatas[i].currency_gid));//币种
        mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
        mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date4);//创建日期
        mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date4);//更新日期
        mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user4.replace("TRINA","DEFAULT"));//创建用户
        mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user4) ? selectDatas[i].update_user4.replace("TRINA","DEFAULT") : null));//更新用户
        mdBasicRateInsertList.add(mdBasicRateInsertMap);

        selectDatas[i].put("handle_msg", "success");
        selectDatas[i].put("handle_status", "S");
        var successMap = selectDatas[i]
        successMap.remove("source_name");
        successMap.remove("dest_name");
        successMap.remove("loc_erp_id");
        successList.add(successMap);
      }

      // logmsg("===========错误未同步数据============" + errorList);
      logmsg("===========mdBasicRateInsertList.length============" + mdBasicRateInsertList.length);
      $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList);

      logmsg("===========errorList.length============" + errorList.length);
      $.queryService.batchUpdate("cmbu_oversea_rate_middle", errorList, "handle_msg", "handle_status");

      logmsg("===========successList.length============" + successList.length);
      $.queryService.batchUpdate("cmbu_oversea_rate_middle", successList, "handle_msg", "handle_status");
    }else {
      flag = false;
    }
  }

  //更新时间
  var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+2/3,expiration_date=expiration_date+2/3 where rate_name = '国际运费(海、陆、空)' and execute_bu = 'CMBU'"
  logmsg("===========updateDateSql============" + updateDateSql);
  $.queryService.jdbcTemplate.update(updateDateSql);
  logmsg("===============getCmbuOverSeaRate4DatasFromMiddle===============end============")
}

//从中间表获取组件费率明细并更新对应费率头数据
tasks.getCmbuRateLine4DatasFromMiddle = function($, taskContext, args){
  logmsg("===============getCmbuRateLine4DatasFromMiddle==============start===========")
  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }
  //查询所有数据
  var flag = true;
  var overSeaToInlandRateIdList = common.arrayList();
  while (flag) {
    var selectSql = "select line.*,rate1.id as rate1_id, rate2.id as rate2_id, rate3.id as rate3_id, rate4.id as rate4_id, rate5.id as rate5_id, rate1.equipment_id as rate1_equipment_id, rate1.equipment as rate1_equipment, rate2.equipment_id as rate2_equipment_id, rate2.equipment as rate2_equipment, rate3.equipment_id as rate3_equipment_id, rate3.equipment as rate3_equipment, rate4.equipment_id as rate4_equipment_id, rate4.equipment as rate4_equipment, rate5.equipment_id as rate5_equipment_id, rate5.equipment as rate5_equipment, inlandMiddle.attribute12 as attribute12 from tri_cmbu_rate_line_middle line left join tri_tm_basic_rate rate1 on rate1.rate_mark = line.rate_geo_gid and rate1.rate_name = '国内陆运费率' and rate1.execute_bu = 'CMBU' left join tri_tm_basic_rate rate2 on rate2.rate_mark = line.rate_geo_gid and rate2.rate_name = '国际拖车费率' and rate2.execute_bu = 'CMBU' left join tri_tm_basic_rate rate3 on rate3.rate_mark = 'localCharge-'||line.rate_geo_gid and rate3.rate_name = '国际起运港港杂费' and rate3.execute_bu = 'CMBU' left join tri_tm_basic_rate rate4 on rate4.rate_mark = line.rate_geo_gid and rate4.rate_name = '国际运费(海、陆、空)' and rate4.execute_bu = 'CMBU' left join tri_cmbu_oversea_rate_middle middle on middle.rate_geo_gid1 = line.rate_geo_gid left join tri_tm_basic_rate rate5 on rate5.rate_mark = middle.rate_geo_gid left join tri_cmbu_inland_rate_middle inlandMiddle on inlandMiddle.rate_geo_gid = line.rate_geo_gid where line.handle_status is null and rownum <= 30000"
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("===========selectDatas.length============" + selectDatas.length);

    if (selectDatas.length > 0) {
      var mdBasicLineRateInsertList = common.arrayList();
      var errorList = common.arrayList();
      var successList = common.arrayList();
      var mdBasicRateUpdateMap = common.hashMap();
      var operationFeesMap = common.hashMap();
      for (var i = 0; i < selectDatas.length; i++) {
        var mdBasicLineRateInsertMap = common.hashMap();
        if (common.isNullOrEmpty(selectDatas[i].cost_code_gid)) {
          selectDatas[i].put("handle_msg", "脏数据["+ selectDatas[i].cost_code_gid +"]")
          selectDatas[i].put("handle_status", "E");
          errorList.add(selectDatas[i]);
          continue;
        }
        mdBasicLineRateInsertMap.put("cost_type",selectDatas[i].cost_code_gid.replaceAll("TRINA.",""));
        mdBasicLineRateInsertMap.put("old_sys_id",selectDatas[i].id);
        mdBasicLineRateInsertMap.put("insert_date4",selectDatas[i].insert_date4);//创建日期
        mdBasicLineRateInsertMap.put("update_date4",selectDatas[i].update_date4);//更新日期
        mdBasicLineRateInsertMap.put("insert_user4",selectDatas[i].insert_user4.replace("TRINA","DEFAULT"));//创建用户
        mdBasicLineRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user4) ? selectDatas[i].update_user4.replace("TRINA","DEFAULT") : null));//更新用户

        if (selectDatas[i].cost_code_gid == 'TRINA.单车运费') {
          //国内陆运费率明细
          if (common.isNullOrEmpty(selectDatas[i].rate1_id)) {
            selectDatas[i].put("handle_msg", "未找到对应陆运费率头["+ selectDatas[i].rate_geo_gid +"]")
            selectDatas[i].put("handle_status", "E");
            // var errorMap = selectDatas[i]
            // errorMap.remove("rate1_id");
            // errorMap.remove("rate2_id");
            // errorMap.remove("rate3_id");
            // errorMap.remove("rate4_id");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicLineRateInsertMap.put("basic_rate_id",selectDatas[i].rate1_id);
          }

          //费率表头数据处理
          if (!mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString())) {
            var map = common.hashMap();
            mdBasicRateUpdateMap.put(selectDatas[i].rate1_id.toString(), map)
          }
          //车型箱型处理
          var equipmentName = selectDatas[i].low_value1;
          if (common.isNullOrEmpty(equipmentName)) {
            equipmentName = selectDatas[i].low_value3;
          }
          if (common.isNullOrEmpty(equipmentName)) {
            equipmentName = selectDatas[i].attribute12;
          }
          if (equipmentName == '单托') {
            equipmentName = '按托'
          }
          if (common.isNullOrEmpty(equipmentName)) {
            selectDatas[i].put("handle_msg", "未找到对应运输工具-1["+ equipmentName +"]")
            selectDatas[i].put("handle_status", "E");
            // var errorMap = selectDatas[i]
            // errorMap.remove("rate1_id");
            // errorMap.remove("rate2_id");
            // errorMap.remove("rate3_id");
            // errorMap.remove("rate4_id");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            equipmentName = equipmentName.replaceAll("TRINA.","")
            if (!equipmentDataMap.get(equipmentName)) {
              selectDatas[i].put("handle_msg", "未找到对应运输工具-2["+ equipmentName +"]")
              selectDatas[i].put("handle_status", "E");
              // var errorMap = selectDatas[i]
              // errorMap.remove("rate1_id");
              // errorMap.remove("rate2_id");
              // errorMap.remove("rate3_id");
              // errorMap.remove("rate4_id");
              errorList.add(selectDatas[i]);
              continue;
            }else {
              mdBasicLineRateInsertMap.put("equipment_id",equipmentDataMap.get(equipmentName));
              mdBasicLineRateInsertMap.put("equipment",equipmentName);
              mdBasicLineRateInsertMap.put("code",equipmentName);

              if(equipmentName == "4M2平板"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("4m2_flat", selectDatas[i].charge_amount)
              }else if(equipmentName == "6M8平板"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("6m8_flat", selectDatas[i].charge_amount)
              }else if(equipmentName == "9M6平板"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("9m6_flat", selectDatas[i].charge_amount)
              }else if(equipmentName == "13M平板"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("13m_flat", selectDatas[i].charge_amount)
              }else if(equipmentName == "13M75平板"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("13m75_flat", selectDatas[i].charge_amount)
              }else if(equipmentName == "17M5平板"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("4m2_box", selectDatas[i].charge_amount)
              }else if(equipmentName == "4M2厢车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("4m2_flat", selectDatas[i].charge_amount)
              }else if(equipmentName == "6M8厢车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("6m8_box", selectDatas[i].charge_amount)
              }else if(equipmentName == "9M6厢车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("9m6_box", selectDatas[i].charge_amount)
              }else if(equipmentName == "13M厢车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("13m_box", selectDatas[i].charge_amount)
              }else if(equipmentName == "16M5厢车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("16m5_box", selectDatas[i].charge_amount)
              }else if(equipmentName == "17M5厢车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("17m5_box", selectDatas[i].charge_amount)
              }else if(equipmentName == "6M8飞翼"){  mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("6m8_wing", selectDatas[i].charge_amount)
              }else if(equipmentName == "9M6飞翼"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("9m6_wing", selectDatas[i].charge_amount)
              }else if(equipmentName == "13M飞翼"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("13m_wing", selectDatas[i].charge_amount)
              }else if(equipmentName == "16M5飞翼"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("16m5_wing", selectDatas[i].charge_amount)
              }else if(equipmentName == "17M5飞翼"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("17m5_wing", selectDatas[i].charge_amount)
              }else if(equipmentName == "4M2危化品车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("4m2_danger", selectDatas[i].charge_amount)
              }else if(equipmentName == "6M8危化品车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("6m8_danger", selectDatas[i].charge_amount)
              }else if(equipmentName == "6M8恒温车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("6m8_ct", selectDatas[i].charge_amount)
              }else if(equipmentName == "9M6恒温车"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("9m6_ct", selectDatas[i].charge_amount)
              }else if(equipmentName == "配载"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("stowage", selectDatas[i].charge_amount)
              }else if(equipmentName == "公路按托"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("gl_pallet", selectDatas[i].charge_amount)
              }else if(equipmentName == "公铁按托"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("gt_pallet", selectDatas[i].charge_amount)
              }else if(equipmentName == "公水按托"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("gs_pallet", selectDatas[i].charge_amount)
              }else if(equipmentName == "按托"){ mdBasicRateUpdateMap.get(selectDatas[i].rate1_id.toString()).put("by_pallet", selectDatas[i].charge_amount)
              }else{
                selectDatas[i].put("handle_msg", "非国内陆运费率明细车型["+ equipmentName +"]")
                selectDatas[i].put("handle_status", "E");
                // var errorMap = selectDatas[i]
                // errorMap.remove("rate1_id");
                // errorMap.remove("rate2_id");
                // errorMap.remove("rate3_id");
                // errorMap.remove("rate4_id");
                errorList.add(selectDatas[i]);
                continue;
              }
            }
          }
        }else if (selectDatas[i].cost_code_gid == 'TRINA.内陆运费') {
          //国际拖车费率
          var rateNeiLuId = selectDatas[i].rate2_id;
          if (common.isNullOrEmpty(selectDatas[i].rate2_id)) {
            //内陆运费为找到拖车费率头时，可能是海外直达的海运费率
            if (common.isNullOrEmpty(selectDatas[i].rate4_id)) {
              selectDatas[i].put("handle_msg", "未找到对应拖车费率头["+ selectDatas[i].rate_geo_gid +"]")
              selectDatas[i].put("handle_status", "E");
              // var errorMap = selectDatas[i]
              // errorMap.remove("rate1_id");
              // errorMap.remove("rate2_id");
              // errorMap.remove("rate3_id");
              // errorMap.remove("rate4_id");
              errorList.add(selectDatas[i]);
              continue;
            }else {
              rateNeiLuId = selectDatas[i].rate4_id;
              overSeaToInlandRateIdList.add(selectDatas[i].rate4_id);
              mdBasicLineRateInsertMap.put("basic_rate_id",selectDatas[i].rate4_id);
            }
          }else {
            mdBasicLineRateInsertMap.put("basic_rate_id",selectDatas[i].rate2_id);
          }

          //费率表头数据处理
          if (!mdBasicRateUpdateMap.get(rateNeiLuId.toString())) {
            var map = common.hashMap();
            mdBasicRateUpdateMap.put(rateNeiLuId.toString(), map)
          }
          //车型箱型处理
          var equipmentName = selectDatas[i].low_value1;
          if (common.isNullOrEmpty(equipmentName)) {
            equipmentName = selectDatas[i].low_value3;
          }
          if (common.isNullOrEmpty(equipmentName)) {
            equipmentName = selectDatas[i].attribute12;
          }
          if (equipmentName == '单托') {
            equipmentName = '按托'
          }
          if (common.isNullOrEmpty(equipmentName)) {
            selectDatas[i].put("handle_msg", "未找到对应运输工具-3["+ equipmentName +"]")
            selectDatas[i].put("handle_status", "E");
            // var errorMap = selectDatas[i]
            // errorMap.remove("rate1_id");
            // errorMap.remove("rate2_id");
            // errorMap.remove("rate3_id");
            // errorMap.remove("rate4_id");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            equipmentName = equipmentName.replaceAll("TRINA.","")
            if (!equipmentDataMap.get(equipmentName)) {
              selectDatas[i].put("handle_msg", "未找到对应运输工具-4["+ equipmentName +"]")
              selectDatas[i].put("handle_status", "E");
              // var errorMap = selectDatas[i]
              // errorMap.remove("rate1_id");
              // errorMap.remove("rate2_id");
              // errorMap.remove("rate3_id");
              // errorMap.remove("rate4_id");
              errorList.add(selectDatas[i]);
              continue;
            }else {
              mdBasicLineRateInsertMap.put("equipment_id",equipmentDataMap.get(equipmentName));
              mdBasicLineRateInsertMap.put("equipment",equipmentName);
              mdBasicLineRateInsertMap.put("code",equipmentName);

              if(equipmentName == "20GP"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("20gp", selectDatas[i].charge_amount)
              }else if(equipmentName == "20DC"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("20dc", selectDatas[i].charge_amount)
              }else if(equipmentName == "20RF"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("20rf", selectDatas[i].charge_amount)
              }else if(equipmentName == "20OT"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("20ot", selectDatas[i].charge_amount)
              }else if(equipmentName == "20FR"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("20fr", selectDatas[i].charge_amount)
              }else if(equipmentName == "40GP"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40gp", selectDatas[i].charge_amount)
              }else if(equipmentName == "40DC"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40dc", selectDatas[i].charge_amount)
              }else if(equipmentName == "40HC"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40hc", selectDatas[i].charge_amount)
              }else if(equipmentName == "40HQ"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40hq", selectDatas[i].charge_amount)
              }else if(equipmentName == "40RF"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40rf", selectDatas[i].charge_amount)
              }else if(equipmentName == "40RH"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40rh", selectDatas[i].charge_amount)
              }else if(equipmentName == "40OT"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40ot", selectDatas[i].charge_amount)
              }else if(equipmentName == "40FR"){  mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("40fr", selectDatas[i].charge_amount)
              }else if(equipmentName == "45GP"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("45gp", selectDatas[i].charge_amount)
              }else if(equipmentName == "45HC"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("45hc", selectDatas[i].charge_amount)
              }else if(equipmentName == "45RF"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("45rf", selectDatas[i].charge_amount)
              }else if(equipmentName == "45RH"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("45rh", selectDatas[i].charge_amount)
              }else if(equipmentName == "LCL"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("lcl", selectDatas[i].charge_amount)
              }else if(equipmentName == "AIR"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("air", selectDatas[i].charge_amount)
              }else if(equipmentName == "框架箱"){ mdBasicRateUpdateMap.get(rateNeiLuId.toString()).put("large", selectDatas[i].charge_amount)
              }else{
                selectDatas[i].put("handle_msg", "非拖车费率明细箱型["+ equipmentName +"]")
                selectDatas[i].put("handle_status", "E");
                // var errorMap = selectDatas[i]
                // errorMap.remove("rate1_id");
                // errorMap.remove("rate2_id");
                // errorMap.remove("rate3_id");
                // errorMap.remove("rate4_id");
                errorList.add(selectDatas[i]);
                continue;
              }
            }
          }
        }else if (selectDatas[i].cost_code_gid == 'TRINA.订舱费' || selectDatas[i].cost_code_gid == 'TRINA.报关费' || selectDatas[i].cost_code_gid == 'TRINA.THC' || selectDatas[i].cost_code_gid == 'TRINA.港建费' || selectDatas[i].cost_code_gid == 'TRINA.安保费' || selectDatas[i].cost_code_gid == 'TRINA.设备管理费' || selectDatas[i].cost_code_gid == 'TRINA.VGM' || selectDatas[i].cost_code_gid == 'TRINA.舱单费' || selectDatas[i].cost_code_gid == 'TRINA.文件' || selectDatas[i].cost_code_gid == 'TRINA.封志' || selectDatas[i].cost_code_gid == 'TRINA.场站费') {
          //港杂费
          if (common.isNullOrEmpty(selectDatas[i].rate3_id)) {
            selectDatas[i].put("handle_msg", "未找到对应localCharge费率头["+ selectDatas[i].rate_geo_gid +"]")
            selectDatas[i].put("handle_status", "E");
            // var errorMap = selectDatas[i]
            // errorMap.remove("rate1_id");
            // errorMap.remove("rate2_id");
            // errorMap.remove("rate3_id");
            // errorMap.remove("rate4_id");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicLineRateInsertMap.put("basic_rate_id",selectDatas[i].rate3_id);
            mdBasicLineRateInsertMap.put("equipment_id",selectDatas[i].rate3_equipment_id);
            mdBasicLineRateInsertMap.put("equipment",selectDatas[i].rate3_equipment);
            mdBasicLineRateInsertMap.put("code",selectDatas[i].rate3_equipment);
          }

          //费率表头数据处理
          if (!mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString())) {
            var map = common.hashMap();
            mdBasicRateUpdateMap.put(selectDatas[i].rate3_id.toString(), map)
          }
          if (selectDatas[i].cost_code_gid == 'TRINA.订舱费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("booking_fees", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.报关费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("customs_charges", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.THC') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("thc", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.港建费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("port_construction_fee", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.安保费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("security_fees", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.设备管理费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("equip_management_fee", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.VGM') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("vgm", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.舱单费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("manifest_fees", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.文件') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("doc_fees", selectDatas[i].charge_amount);
            mdBasicLineRateInsertMap.put("cost_type", "文件费");
          }else if (selectDatas[i].cost_code_gid == 'TRINA.封志') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("seal_fees", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.场站费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate3_id.toString()).put("station_fees", selectDatas[i].charge_amount);
          }
        }else if (selectDatas[i].cost_code_gid == 'TRINA.空运费' || selectDatas[i].cost_code_gid == 'TRINA.海运费' || selectDatas[i].cost_code_gid == 'TRINA.单票费用') {
          //海运费1
          if (common.isNullOrEmpty(selectDatas[i].rate4_id)) {
            selectDatas[i].put("handle_msg", "未找到对应海运费率费率头-1["+ selectDatas[i].rate_geo_gid +"]")
            selectDatas[i].put("handle_status", "E");
            // var errorMap = selectDatas[i]
            // errorMap.remove("rate1_id");
            // errorMap.remove("rate2_id");
            // errorMap.remove("rate3_id");
            // errorMap.remove("rate4_id");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicLineRateInsertMap.put("basic_rate_id",selectDatas[i].rate4_id);
            mdBasicLineRateInsertMap.put("equipment_id",selectDatas[i].rate4_equipment_id);
            mdBasicLineRateInsertMap.put("equipment",selectDatas[i].rate4_equipment);
            mdBasicLineRateInsertMap.put("code",selectDatas[i].rate4_equipment);
          }

          //费率表头数据处理
          if (!mdBasicRateUpdateMap.get(selectDatas[i].rate4_id.toString())) {
            var map = common.hashMap();
            mdBasicRateUpdateMap.put(selectDatas[i].rate4_id.toString(), map)
          }
          if (selectDatas[i].cost_code_gid == 'TRINA.空运费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate4_id.toString()).put("air_unit_price", selectDatas[i].charge_amount);
          }else if (selectDatas[i].cost_code_gid == 'TRINA.海运费') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate4_id.toString()).put("sea_container_fees", selectDatas[i].charge_amount);
            mdBasicLineRateInsertMap.put("cost_type", "海运费单价");
          }else if (selectDatas[i].cost_code_gid == 'TRINA.单票费用') {
            mdBasicRateUpdateMap.get(selectDatas[i].rate4_id.toString()).put("sea_vote_fees", selectDatas[i].charge_amount);
            mdBasicLineRateInsertMap.put("cost_type", "海运单票费用");
          }
        }else if (selectDatas[i].cost_code_gid == 'TRINA.长约操作费') {
          if (!operationFeesMap.get(selectDatas[i].id)) {
            operationFeesMap.put(selectDatas[i].id, "1");
          }else {
            continue;
          }
          //海运费2
          var rate_id = selectDatas[i].rate5_id;
          if (common.isNullOrEmpty(selectDatas[i].rate5_id)) {
            if (common.isNullOrEmpty(selectDatas[i].rate4_id)) {
              selectDatas[i].put("handle_msg", "未找到对应海运费率费率头-操作费1["+ selectDatas[i].rate_geo_gid +"]")
              selectDatas[i].put("handle_status", "E");
              // var errorMap = selectDatas[i]
              // errorMap.remove("rate1_id");
              // errorMap.remove("rate2_id");
              // errorMap.remove("rate3_id");
              // errorMap.remove("rate4_id");
              errorList.add(selectDatas[i]);
              continue;
            }else {
              rate_id = selectDatas[i].rate4_id;
              mdBasicLineRateInsertMap.put("basic_rate_id",selectDatas[i].rate4_id);
              mdBasicLineRateInsertMap.put("equipment_id",selectDatas[i].rate4_equipment_id);
              mdBasicLineRateInsertMap.put("equipment",selectDatas[i].rate4_equipment);
              mdBasicLineRateInsertMap.put("code",selectDatas[i].rate4_equipment);
            }
          }else {
            mdBasicLineRateInsertMap.put("basic_rate_id",selectDatas[i].rate5_id);
            mdBasicLineRateInsertMap.put("equipment_id",selectDatas[i].rate5_equipment_id);
            mdBasicLineRateInsertMap.put("equipment",selectDatas[i].rate5_equipment);
            mdBasicLineRateInsertMap.put("code",selectDatas[i].rate5_equipment);
          }

          //费率表头数据处理
          if (!mdBasicRateUpdateMap.get(rate_id.toString())) {
            var map = common.hashMap();
            mdBasicRateUpdateMap.put(rate_id.toString(), map)
          }
          mdBasicRateUpdateMap.get(rate_id.toString()).put("operation_fees", selectDatas[i].charge_amount);
          mdBasicLineRateInsertMap.put("cost_type", "操作费");
        }else {
          //目的港费用暂不处理
          selectDatas[i].put("handle_msg", "暂不处理费用类型["+ selectDatas[i].cost_code_gid +"]")
          selectDatas[i].put("handle_status", "E");
          // var errorMap = selectDatas[i]
          // errorMap.remove("rate1_id");
          // errorMap.remove("rate2_id");
          // errorMap.remove("rate3_id");
          // errorMap.remove("rate4_id");
          errorList.add(selectDatas[i]);
          continue;
        }

        mdBasicLineRateInsertMap.put("price",selectDatas[i].charge_amount);//价格
        mdBasicLineRateInsertMap.put("currency",((selectDatas[i].charge_currency_gid == 'CNY') ? "RMB" : selectDatas[i].charge_currency_gid));//币种
        mdBasicLineRateInsertMap.put("data_source","TMS4");
        mdBasicLineRateInsertMap.put("execute_bu","CMBU");
        // mdBasicLineRateInsertMap.put("old_sys_id","CMBU");//老系统ID

        //判断计费方式
        var oper1_gid = selectDatas[i].oper1_gid;
        var left_operand1 = selectDatas[i].left_operand1;
        var low_value1 = selectDatas[i].low_value1;
        var and_or1 = selectDatas[i].and_or1;

        var oper2_gid = selectDatas[i].oper2_gid;
        var left_operand2 = selectDatas[i].left_operand2;
        var low_value2 = selectDatas[i].low_value2;
        var and_or2 = selectDatas[i].and_or2;

        var oper3_gid = selectDatas[i].oper3_gid;
        var left_operand3 = selectDatas[i].left_operand3;
        var low_value3 = selectDatas[i].low_value3;
        var and_or3 = selectDatas[i].and_or3;

        var charge_multiplier = selectDatas[i].charge_multiplier;
        if (low_value1 == 'TRINA.RATE_ORDER') {
          if (charge_multiplier == 'SHIPMENT') {
            mdBasicLineRateInsertMap.put("pricing_method","按票");
            mdBasicLineRateInsertMap.put("custom_arg1","按票");
          }else {
            selectDatas[i].put("handle_msg", "未知计费方式-1["+ charge_multiplier +"]")
            selectDatas[i].put("handle_status", "E");
            // var errorMap = selectDatas[i]
            // errorMap.remove("rate1_id");
            // errorMap.remove("rate2_id");
            // errorMap.remove("rate3_id");
            // errorMap.remove("rate4_id");
            errorList.add(selectDatas[i]);
            continue;
          }
        }else if (left_operand1 == 'SHIPMENT.EQUIPMENT.EQUIPMENT_GROUP_GID') {
          if (!common.isNullOrEmpty(low_value3)) {
            //low_value3不为空时，low_value1：TRINA.箱型--LOW_VALUE3:关联的操作费率标识
            if (selectDatas[i].cost_code_gid == 'TRINA.单车运费') {
              mdBasicLineRateInsertMap.put("pricing_method","按车");
              mdBasicLineRateInsertMap.put("custom_arg1","按车");
            }else {
              mdBasicLineRateInsertMap.put("pricing_method","按柜");
              mdBasicLineRateInsertMap.put("custom_arg1","按柜");
            }
          }else {
            //low_value3为空时，low_value1:TRINA.车型/TRINA.AIR/TRINA.LCL--看计价方式字段charge_multiplie：SHIPMENT=按车、SHIPMENT.VOLUME=按体积、SHIPMENT.WEIGHT=按重量、SHIPMENT.SHIPUNITS=按托
            if (charge_multiplier == 'SHIPMENT') {
              if (selectDatas[i].cost_code_gid == 'TRINA.单车运费') {
                mdBasicLineRateInsertMap.put("pricing_method","按车");
                mdBasicLineRateInsertMap.put("custom_arg1","按车");
              }else {
                mdBasicLineRateInsertMap.put("pricing_method","按柜");
                mdBasicLineRateInsertMap.put("custom_arg1","按柜");
              }
            }else if (charge_multiplier == 'SHIPMENT.VOLUME') {
              mdBasicLineRateInsertMap.put("pricing_method","按体积");
              mdBasicLineRateInsertMap.put("custom_arg1","按体积");
            }else if (charge_multiplier == 'SHIPMENT.WEIGHT') {
              mdBasicLineRateInsertMap.put("pricing_method","按重量");
              mdBasicLineRateInsertMap.put("custom_arg1","按重量");
            }else if (charge_multiplier == 'SHIPMENT.SHIPUNITS') {
              mdBasicLineRateInsertMap.put("pricing_method","按托");
              mdBasicLineRateInsertMap.put("custom_arg1","按托");
            }else {
              selectDatas[i].put("handle_msg", "未知计费方式-2["+ charge_multiplier +"]")
              selectDatas[i].put("handle_status", "E");
              // var errorMap = selectDatas[i]
              // errorMap.remove("rate1_id");
              // errorMap.remove("rate2_id");
              // errorMap.remove("rate3_id");
              // errorMap.remove("rate4_id");
              errorList.add(selectDatas[i]);
              continue;
            }
          }
        }else {
          if (charge_multiplier == 'SHIPMENT.SHIPUNITS') {
            mdBasicLineRateInsertMap.put("pricing_method","按托");
            mdBasicLineRateInsertMap.put("custom_arg1","按托");
          }else {
            selectDatas[i].put("handle_msg", "未知计费方式-3["+ charge_multiplier +"]")
            selectDatas[i].put("handle_status", "E");
            // var errorMap = selectDatas[i]
            // errorMap.remove("rate1_id");
            // errorMap.remove("rate2_id");
            // errorMap.remove("rate3_id");
            // errorMap.remove("rate4_id");
            errorList.add(selectDatas[i]);
            continue;
          }
        }


        mdBasicLineRateInsertList.add(mdBasicLineRateInsertMap);
        selectDatas[i].put("handle_msg", "success");
        selectDatas[i].put("handle_status", "S");
        var successMap = selectDatas[i]
        successList.add(successMap);
      }

      //插表
      $.queryService.batchInsert("tm_basic_line_rate", mdBasicLineRateInsertList);

      logmsg("===========errorList.length============" + errorList.length);
      $.queryService.batchUpdate("cmbu_rate_line_middle", errorList, "handle_msg", "handle_status");

      logmsg("===========successList.length============" + successList.length);
      logmsg("===========operationFeesMap.size()============" + operationFeesMap.size());
      $.queryService.batchUpdate("cmbu_rate_line_middle", successList, "handle_msg", "handle_status");

      //处理头数据
      logmsg("===========mdBasicRateUpdateMap.size()============" + mdBasicRateUpdateMap.size());
      var mdBasicRateUpdateList = common.arrayList();
      var mdBasicRateUpdateIdList = common.arrayList();
      var countt = 0;
      for(var key in mdBasicRateUpdateMap){
        // logmsg("===========typeof(key)============" + typeof(key));
        if (mdBasicRateUpdateIdList.length <= 1999) {
          mdBasicRateUpdateIdList.add(key);
        }else {
          var list = $.queryService.select("tm_basic_rate").in("id",mdBasicRateUpdateIdList).eq("execute_bu", "CMBU").findAll();
          mdBasicRateUpdateList.addAll(list);
          mdBasicRateUpdateIdList.clear();
          mdBasicRateUpdateIdList.add(key);
        }

        if (countt == mdBasicRateUpdateMap.size() - 1 && mdBasicRateUpdateIdList.length > 0) {
          var list = $.queryService.select("tm_basic_rate").in("id",mdBasicRateUpdateIdList).eq("execute_bu", "CMBU").findAll();
          mdBasicRateUpdateList.addAll(list);
          mdBasicRateUpdateIdList.clear();
        }
        countt++
      }

      logmsg("===========mdBasicRateUpdateList.length============" + mdBasicRateUpdateList.length);

      for (var j = 0; j < mdBasicRateUpdateList.length; j++) {
        // logmsg("===========typeof(mdBasicRateUpdateList[j].id)============" + typeof(mdBasicRateUpdateList[j].id));
        var map = mdBasicRateUpdateMap.get(mdBasicRateUpdateList[j].id.toString());
        // logmsg("===========map============" + map);
        for (var key in map) {
          mdBasicRateUpdateList[j].put(key, map.get(key));
        }
        mdBasicRateUpdateMap.remove(key);
        continue;
      }

      $.queryService.batchUpdate("tm_basic_rate", mdBasicRateUpdateList,"stowage","by_pallet","gl_pallet","gt_pallet","gs_pallet","4m2_flat","6m8_flat","9m6_flat","13m_flat","13m75_flat","17m5_flat","4m2_box","6m8_box","9m6_box","13m_box","16m5_box","17m5_box","6m8_wing","9m6_wing","13m_wing","16m5_wing","17m5_wing","4m2_danger","6m8_danger","6m8_ct","9m6_ct","20gp","20dc","20rf","20ot","20fr","40gp","40dc","40hc","40hq","40rf","40rh","40ot","40fr","45gp","45hc","45rf","45rh","lcl","air","large","customs_charges","thc","booking_fees","doc_fees","seal_fees","vgm","manifest_fees","security_fees","port_charges","slotting_fees","per_container_fees","per_vote_fees","port_construction_fee","station_fees","equip_management_fee","data_transmission_fee","sea_container_fees","sea_vote_fees","air_unit_price","air_single_vote","land_unit_price","land_single_vote","rail_unit_price","rail_single_vote","operation_fees","dest_per_container","dest_per_bl","dest_trailer_fees","dest_trailer_per");
    }else {
      flag = false;
    }
  }

  logmsg("===========overSeaToInlandRateIdList============" + overSeaToInlandRateIdList);
  logmsg("===========overSeaToInlandRateIdList.length============" + overSeaToInlandRateIdList.length);
  if (overSeaToInlandRateIdList.length > 0) {
    $.queryService.createUpdate("tm_basic_rate").in("id", overSeaToInlandRateIdList).set("rate_name", "国际拖车费率").update();
  }
  logmsg("===============getCmbuRateLine4DatasFromMiddle===============end============")
}
