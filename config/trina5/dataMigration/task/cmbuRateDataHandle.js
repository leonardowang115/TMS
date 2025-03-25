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
  var selectGroupSourceAndDestLocSql = "select * from (select replace(rate.source_location_gid,'TRINA.','') as loc_xid from tri_cmbu_inland_rate_middle rate where rate.source_geo_hierarchy_gid = 'LOCATION' group by replace(rate.source_location_gid,'TRINA.','') UNION select REPLACE(rate.dest_location_gid,'TRINA.','') as loc_xid from tri_cmbu_inland_rate_middle rate where rate.dest_geo_hierarchy_gid = 'LOCATION' group by REPLACE(rate.dest_location_gid,'TRINA.','')) order by loc_xid desc";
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
        var quotation_description = '';
        var rate_type = ''
        if (selectDatas[i].attribute20 == '国内大表格点-点') {
          quotation_description = '';
          rate_type = '国内大表格点-点'
        }else if (selectDatas[i].attribute20 == '国内大表格城市-城市') {
          quotation_description = '';
          rate_type = '国内大表格城市-城市'
        }else if (selectDatas[i].attribute20 == '国内询价') {
          quotation_description = '物流询价';
          rate_type = ''
        }else if (selectDatas[i].attribute20 == '国内招标') {
          quotation_description = '物流招标';
          rate_type = ''
        }
        mdBasicRateInsertMap.put("rate_type", rate_type);//费率类型
        mdBasicRateInsertMap.put("quotation_description", quotation_description);//报价说明
        mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
        mdBasicRateInsertMap.put("execute_bu", "CMBU");//执行BU(事业部)
        mdBasicRateInsertMap.put("rate_name", "国内陆运费率");//费率大类
        mdBasicRateInsertMap.put("currency", "RMB");//币种
        mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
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
  var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国内陆运费率' and execute_bu = 'CMBU'"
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
  var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国际拖车费率' and execute_bu = 'CMBU'"
  logmsg("===========updateDateSql============" + updateDateSql);
  $.queryService.jdbcTemplate.update(updateDateSql);

  var updateDateSql2 = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国际起运港港杂费' and execute_bu = 'CMBU'"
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
  var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国际运费(海、陆、空)' and execute_bu = 'CMBU'"
  logmsg("===========updateDateSql============" + updateDateSql);
  $.queryService.jdbcTemplate.update(updateDateSql);
  logmsg("===============getCmbuOverSeaRate4DatasFromMiddle===============end============")
}

//从中间表获取组件费率明细并更新对应费率头数据
tasks.getCmbuRateLine4DatasFromMiddle = function($, taskContext, args){
  logmsg("===============getCmbuRateLine4DatasFromMiddle==============start===========")

  //查询所有数据
  logmsg("===============getCmbuRateLine4DatasFromMiddle===============end============")
}
