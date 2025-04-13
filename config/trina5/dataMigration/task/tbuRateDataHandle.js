function logmsg(msg) {
    common.getLogger("**********tbuRateDataHandle.js**********").info(msg);
}

//支架陆运费率头
tasks.getTbuInlandRate4Datas = function($, taskContext, args){
  logmsg("===============getTbuInlandRate4Datas==============start===========")

  var selectSql = "select rate.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name,loc.attribute20 from tri_inland_transport_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = rate.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = rate.dest_location_gid";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  var selectGroupServSql = "select loc.attribute20 from tri_inland_transport_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  var selectGroupSourceAndDestLocSql = "select * from (select (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) as loc_xid from tri_inland_transport_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.source_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end) as loc_xid from tri_inland_transport_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.dest_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var checkLocDataMap = common.hashMap();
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

  var mdBasicRateInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateInsertMap = common.hashMap();
    //承运商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
      if (!checkServDataMap.get(selectDatas[i].attribute20)) {
        selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
        mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
        mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].attribute20).carrier_code);
      }
    }
    //始发地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
        mdBasicRateInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
        mdBasicRateInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
        mdBasicRateInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
        mdBasicRateInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
      }
    }
    //目的地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
        mdBasicRateInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
        mdBasicRateInsertMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
        mdBasicRateInsertMap.put("dest_location_district", checkLocDataMap.get(selectDatas[i].dest_name).md_location_district);
        mdBasicRateInsertMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
      }
    }


    mdBasicRateInsertMap.put("rate_mark", selectDatas[i].rate_geo_gid);//标识
    mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//编号
    mdBasicRateInsertMap.put("rate_status", selectDatas[i].is_active);//激活状态
    mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
    mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期
    mdBasicRateInsertMap.put("4m2_flat", selectDatas[i].get("4m2_flat"));//4M2平板
    mdBasicRateInsertMap.put("6m8_flat", selectDatas[i].get("6m8_flat"));//6M8平板
    mdBasicRateInsertMap.put("9m6_flat", selectDatas[i].get("9m6_flat"));//9M6平板
    mdBasicRateInsertMap.put("13m_flat", selectDatas[i].get("13m_flat"));//13M平板
    mdBasicRateInsertMap.put("13m75_flat", selectDatas[i].get("13m75_flat"));//13M75平板
    mdBasicRateInsertMap.put("17m5_flat", selectDatas[i].get("17m5_flat"));//17M5平板
    mdBasicRateInsertMap.put("4m2_box", selectDatas[i].get("4m2_box"));//4M2厢车
    mdBasicRateInsertMap.put("6m8_box", selectDatas[i].get("6m8_box"));//6M8厢车
    mdBasicRateInsertMap.put("9m6_box", selectDatas[i].get("9m6_box"));//9M6厢车
    mdBasicRateInsertMap.put("13m_box", selectDatas[i].get("13m_box"));//13M厢车
    mdBasicRateInsertMap.put("16m5_box", selectDatas[i].get("16m5_box"));//16M5厢车
    mdBasicRateInsertMap.put("17m5_box", selectDatas[i].get("17m5_box"));//17M5厢车
    mdBasicRateInsertMap.put("6m8_wing", selectDatas[i].get("6m8_wing"));//6M8飞翼
    mdBasicRateInsertMap.put("9m6_wing", selectDatas[i].get("9m6_wing"));//9M6飞翼
    mdBasicRateInsertMap.put("13m_wing", selectDatas[i].get("13m_wing"));//13M飞翼
    mdBasicRateInsertMap.put("16m5_wing", selectDatas[i].get("16m5_wing"));//16M5飞翼
    mdBasicRateInsertMap.put("17m5_wing", selectDatas[i].get("17m5_wing"));//17M5飞翼
    mdBasicRateInsertMap.put("stowage", selectDatas[i].lcl);//配载
    mdBasicRateInsertMap.put("is_high_speed", selectDatas[i].is_high_speed);//是否高速
    mdBasicRateInsertMap.put("is_transit", selectDatas[i].is_transit);//是否中转
    mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
    mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
    mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
    mdBasicRateInsertMap.put("quotation_description", selectDatas[i].quotation_escription);//报价说明
    mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
    mdBasicRateInsertMap.put("execute_bu", "TBU");//执行BU(事业部)
    mdBasicRateInsertMap.put("rate_name", "国内陆运费率");//费率大类
    mdBasicRateInsertMap.put("currency", "RMB");//币种
    mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    mdBasicRateInsertList.add(mdBasicRateInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList);

  //更新时间
  // var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国内陆运费率' and execute_bu = 'TBU'"
  // logmsg("===========updateDateSql============" + updateDateSql);
  // $.queryService.jdbcTemplate.update(updateDateSql);
  logmsg("===============getTbuInlandRate4Datas===============end===========")
}

//支架陆运费率明细
tasks.getTbuInlandRateLine4Datas = function($, taskContext, args){
  logmsg("===============getTbuInlandRateLine4Datas==============start===========")

  var selectSql = "select * from tri_inland_transport_rate_line@otmoldprod";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  //预处理费率头信息
  var rateMarkSet = new java.util.HashSet();
  var rateMarkList = common.arrayList();
  var newRateData = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    rateMarkSet.add(selectDatas[i].rate_geo_gid)
  }
  var rateMarkCount = 0;
  logmsg("===========rateMarkSet.size()==========" + rateMarkSet.size());
  rateMarkSet.forEach(function(setr){
    rateMarkCount++;
    if (rateMarkList.length <= 1999) {
      rateMarkList.add(setr)
    }else {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国内陆运费率").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
      rateMarkList.add(setr)
    }

    if (rateMarkCount == rateMarkSet.size()) {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国内陆运费率").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
    }
  })
  var newRateIdMap = common.hashMap();
  for (var i = 0; i < newRateData.length; i++) {
    newRateIdMap.put(newRateData[i].rate_mark, newRateData[i].id)
  }

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  var mdBasicRateLineInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateLineInsertMap = common.hashMap();

    //运输工具基础数据检查
    var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    if (!common.isNullOrEmpty(equipment)) {
      if (!equipmentDataMap.get(equipment)) {
        selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateLineInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
        mdBasicRateLineInsertMap.put("equipment", equipment);
      }
    }

    //费率头数据检查
    if (!common.isNullOrEmpty(selectDatas[i].rate_geo_gid)) {
      if (!newRateIdMap.get(selectDatas[i].rate_geo_gid)) {
        selectDatas[i].put("error_msg", "费率头无数据：["+ selectDatas[i].rate_geo_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateLineInsertMap.put("basic_rate_id", newRateIdMap.get(selectDatas[i].rate_geo_gid));
      }
    }else {
      selectDatas[i].put("error_msg", "该明细数据的费率头GID信息丢失：["+ selectDatas[i].rate_geo_gid +"]");
      errorList.add(selectDatas[i]);
      continue;
    }
    mdBasicRateLineInsertMap.put("old_sys_id", selectDatas[i].id);//ID
    mdBasicRateLineInsertMap.put("cost_type", "单车运费");//费用类型
    mdBasicRateLineInsertMap.put("price", selectDatas[i].price);//价格
    mdBasicRateLineInsertMap.put("currency", (selectDatas[i].currency == 'CNY' ? 'RMB' : selectDatas[i].currency));//币种
    mdBasicRateLineInsertMap.put("custom_arg1", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按车"));//计价方式1
    mdBasicRateLineInsertMap.put("pricing_method", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按车"));//计价方式
    mdBasicRateLineInsertMap.put("execute_bu", "TBU");//执行BU
    mdBasicRateLineInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateLineInsertList.add(mdBasicRateLineInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("=========errorList.length=========" + errorList.length)
  $.queryService.batchInsert("tm_basic_line_rate", mdBasicRateLineInsertList);
  logmsg("===============getTbuInlandRateLine4Datas===============end===========")
}

//支架拖车费率头
tasks.getTbuOverseaInlandRate4Datas = function($, taskContext, args){
  logmsg("===============getTbuOverseaInlandRate4Datas==============start===========")

  var selectSql = "select rate.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name, (case when sourloc.attribute5 = '交通港' then transitloc.location_name else transitloc.location_xid end) as transit_name,loc.attribute20 from tri_oversea_inland_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = rate.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = rate.dest_location_gid left join location@otmoldprod transitloc on transitloc.location_gid = rate.transit_location_gid";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  var selectGroupServSql = "select loc.attribute20 from tri_oversea_inland_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  // var selectGroupSourceAndDestLocSql = "select * from (select rate.source_location_xid as loc_xid from tri_oversea_inland_rate@otmoldprod rate group by rate.source_location_xid UNION select rate.dest_location_xid as loc_xid from tri_oversea_inland_rate@otmoldprod rate group by rate.dest_location_xid UNION select rate.transit_location_xid as loc_xid from tri_oversea_inland_rate@otmoldprod rate group by rate.transit_location_xid) order by loc_xid desc";
  var selectGroupSourceAndDestLocSql = "select * from (select (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) as loc_xid from tri_oversea_inland_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.source_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end) as loc_xid from tri_oversea_inland_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.dest_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else rate.transit_location_xid end) as loc_xid from tri_oversea_inland_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.transit_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.transit_location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var checkLocDataMap = common.hashMap();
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
  // logmsg("==========checkLocDataMap======" + checkLocDataMap);

  var mdBasicRateInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateInsertMap = common.hashMap();
    //承运商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
      if (!checkServDataMap.get(selectDatas[i].attribute20)) {
        selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
        mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
        mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].attribute20).carrier_code);
      }
    }
    //始发地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
        mdBasicRateInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
        mdBasicRateInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
        mdBasicRateInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
        mdBasicRateInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
      }
    }
    //目的地数据检查
    // logmsg("==========selectDatas[i].dest_name======" + selectDatas[i].dest_name);
    // logmsg("==========checkLocDataMap.get(selectDatas[i].dest_name)======" + checkLocDataMap.get(selectDatas[i].dest_name));
    if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "起运港无数据：["+ selectDatas[i].dest_name +"]");
        errorList.add(selectDatas[i]);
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
    }
    //中转地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].transit_name)) {
      if (!checkLocDataMap.get(selectDatas[i].transit_name) || checkLocDataMap.get(selectDatas[i].transit_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "中转地无数据：["+ selectDatas[i].transit_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("transifer_location_id", checkLocDataMap.get(selectDatas[i].transit_name).md_location_id);
        mdBasicRateInsertMap.put("transifer_location", checkLocDataMap.get(selectDatas[i].transit_name).md_location_name);
      }
    }
    //多式联运转化
    var multimodal_transport = ""
    if (selectDatas[i].multimodal_transport == "陆改水") {
      multimodal_transport = "land_to_water";
    }else if (selectDatas[i].multimodal_transport == "陆运") {
      multimodal_transport = "road";
    }else if (selectDatas[i].multimodal_transport == "内装") {
      multimodal_transport = "interior";
    }else if (selectDatas[i].multimodal_transport == "海铁") {
      multimodal_transport = "land_to_railway";
    }


    mdBasicRateInsertMap.put("rate_mark", selectDatas[i].rate_geo_gid);//标识
    mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//编号
    mdBasicRateInsertMap.put("rate_status", selectDatas[i].is_active);//激活状态
    mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
    mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期

    mdBasicRateInsertMap.put("20gp", selectDatas[i].get("20gp"));//20GP-20通用箱
    mdBasicRateInsertMap.put("40gp", selectDatas[i].get("40gp"));//40GP-40通用箱
    mdBasicRateInsertMap.put("40hc", selectDatas[i].get("40hc"));//40HC-40大型箱
    mdBasicRateInsertMap.put("45hc", selectDatas[i].get("45hc"));//45HC-45大型箱
    mdBasicRateInsertMap.put("lcl", selectDatas[i].get("lcl"));//LCL-拼柜
    mdBasicRateInsertMap.put("air", selectDatas[i].get("air"));//AIR-空运
    mdBasicRateInsertMap.put("large", selectDatas[i].get("large"));//框架箱-大型箱

    mdBasicRateInsertMap.put("is_high_speed", selectDatas[i].is_high_speed);//是否高速
    mdBasicRateInsertMap.put("is_transit", selectDatas[i].is_transit);//是否中转
    mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
    mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
    mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
    mdBasicRateInsertMap.put("quotation_description", selectDatas[i].quotation_escription);//报价说明
    mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
    mdBasicRateInsertMap.put("multimodal_transport", multimodal_transport);//多式联运
    mdBasicRateInsertMap.put("execute_bu", "TBU");//执行BU(事业部)
    mdBasicRateInsertMap.put("rate_name", "国际拖车费率");//费率大类
    mdBasicRateInsertMap.put("currency", "RMB");//币种
    mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    mdBasicRateInsertList.add(mdBasicRateInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList);

  //更新时间
  // var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国际拖车费率' and execute_bu = 'TBU'"
  // logmsg("===========updateDateSql============" + updateDateSql);
  // $.queryService.jdbcTemplate.update(updateDateSql);
  logmsg("===============getTbuOverseaInlandRate4Datas===============end===========")
}

//支架拖车费率明细
tasks.getTbuOverseaInlandRateLine4Datas = function($, taskContext, args){
  logmsg("===============getTbuOverseaInlandRateLine4Datas==============start===========")

  var selectSql = "select * from tri_oversea_inland_rate_line@otmoldprod";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  //预处理费率头信息
  var rateMarkSet = new java.util.HashSet();
  var rateMarkList = common.arrayList();
  var newRateData = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    rateMarkSet.add(selectDatas[i].rate_geo_gid)
  }
  var rateMarkCount = 0;
  logmsg("===========rateMarkSet.size()==========" + rateMarkSet.size());
  rateMarkSet.forEach(function(setr){
    rateMarkList.add(setr)
    rateMarkCount++;
    if (rateMarkList.length <= 1999) {
      rateMarkList.add(setr)
    }else {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际拖车费率").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
      rateMarkList.add(setr)
    }

    if (rateMarkCount == rateMarkSet.size()) {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际拖车费率").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
    }
  })
  var newRateIdMap = common.hashMap();
  for (var i = 0; i < newRateData.length; i++) {
    newRateIdMap.put(newRateData[i].rate_mark, newRateData[i].id)
  }

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  var mdBasicRateLineInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateLineInsertMap = common.hashMap();

    //运输工具基础数据检查
    var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    if (!common.isNullOrEmpty(equipment)) {
      if (!equipmentDataMap.get(equipment)) {
        selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateLineInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
        mdBasicRateLineInsertMap.put("equipment", equipment);
      }
    }

    //费率头数据检查
    if (!common.isNullOrEmpty(selectDatas[i].rate_geo_gid)) {
      if (!newRateIdMap.get(selectDatas[i].rate_geo_gid)) {
        selectDatas[i].put("error_msg", "费率头无数据：["+ selectDatas[i].rate_geo_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateLineInsertMap.put("basic_rate_id", newRateIdMap.get(selectDatas[i].rate_geo_gid));
      }
    }else {
      selectDatas[i].put("error_msg", "该明细数据的费率头GID信息丢失：["+ selectDatas[i].rate_geo_gid +"]");
      errorList.add(selectDatas[i]);
      continue;
    }
    mdBasicRateLineInsertMap.put("old_sys_id", selectDatas[i].id);//ID
    mdBasicRateLineInsertMap.put("cost_type", "内陆运费");//费用类型
    mdBasicRateLineInsertMap.put("price", selectDatas[i].price);//价格
    mdBasicRateLineInsertMap.put("currency", (selectDatas[i].currency == 'CNY' ? 'RMB' : selectDatas[i].currency));//币种
    mdBasicRateLineInsertMap.put("custom_arg1", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式1
    mdBasicRateLineInsertMap.put("pricing_method", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式
    mdBasicRateLineInsertMap.put("execute_bu", "TBU");//执行BU
    mdBasicRateLineInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateLineInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    mdBasicRateLineInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    mdBasicRateLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    mdBasicRateLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    mdBasicRateLineInsertList.add(mdBasicRateLineInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_basic_line_rate", mdBasicRateLineInsertList);
  logmsg("===============getTbuOverseaInlandRateLine4Datas===============end===========")
}

//支架localCharge费率头
tasks.getTbuLocalChargeRate4Datas = function($, taskContext, args){
  logmsg("===============getTbuLocalChargeRate4Datas==============start===========")

  var selectSql = "select rate.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name,loc.attribute20 from tri_local_charge_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = rate.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = rate.dest_location_gid";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  var selectGroupServSql = "select loc.attribute20 from tri_local_charge_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  // var selectGroupSourceAndDestLocSql = "select * from (select rate.source_location_xid as loc_xid from tri_local_charge_rate@otmoldprod rate group by rate.source_location_xid UNION select rate.dest_location_xid as loc_xid from tri_local_charge_rate@otmoldprod rate group by rate.dest_location_xid) order by loc_xid desc";
  var selectGroupSourceAndDestLocSql = "select * from (select (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) as loc_xid from tri_local_charge_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.source_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end) as loc_xid from tri_local_charge_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.dest_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  var checkLocDataMap = common.hashMap();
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

  var mdBasicRateInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateInsertMap = common.hashMap();
    //承运商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
      if (!checkServDataMap.get(selectDatas[i].attribute20)) {
        selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
        mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
        mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].attribute20).carrier_code);
      }
    }
    //始发地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
        errorList.add(selectDatas[i]);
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
    }
    //目的地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
        errorList.add(selectDatas[i]);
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
    }
    //运输工具数据检查
    var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    if (!common.isNullOrEmpty(equipment)) {
      if (!equipmentDataMap.get(equipment)) {
        selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
        mdBasicRateInsertMap.put("equipment", equipment);
      }
    }


    mdBasicRateInsertMap.put("rate_mark", selectDatas[i].rate_geo_gid);//标识
    mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//编号
    mdBasicRateInsertMap.put("rate_status", selectDatas[i].is_active);//激活状态
    mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
    mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期

    mdBasicRateInsertMap.put("customs_charges", selectDatas[i].customs_charges);//报关费--按票
    mdBasicRateInsertMap.put("thc", selectDatas[i].thc);//THC-按柜
    mdBasicRateInsertMap.put("booking_fees", selectDatas[i].booking_fees);//订舱费-按柜
    mdBasicRateInsertMap.put("doc_fees", selectDatas[i].doc_fees);//文件费-按票
    mdBasicRateInsertMap.put("seal_fees", selectDatas[i].seal_fees);//封志-按柜
    mdBasicRateInsertMap.put("vgm", selectDatas[i].vgm);//VGM-按柜
    mdBasicRateInsertMap.put("manifest_fees", selectDatas[i].manifest_fees);//舱单费-按票
    mdBasicRateInsertMap.put("security_fees", selectDatas[i].security_fees);//安保费-按柜

    mdBasicRateInsertMap.put("is_high_speed", selectDatas[i].is_high_speed);//是否高速
    mdBasicRateInsertMap.put("is_transit", selectDatas[i].is_transit);//是否中转
    mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
    mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
    mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
    mdBasicRateInsertMap.put("quotation_description", selectDatas[i].quotation_escription);//报价说明
    mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
    mdBasicRateInsertMap.put("execute_bu", "TBU");//执行BU(事业部)
    mdBasicRateInsertMap.put("rate_name", "国际起运港港杂费");//费率大类
    mdBasicRateInsertMap.put("currency", "RMB");//币种
    mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    mdBasicRateInsertList.add(mdBasicRateInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList);

  //更新时间
  // var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国际起运港港杂费' and execute_bu = 'TBU'"
  // logmsg("===========updateDateSql============" + updateDateSql);
  // $.queryService.jdbcTemplate.update(updateDateSql);
  logmsg("===============getTbuLocalChargeRate4Datas===============end===========")
}

//支架localCharge费率明细
tasks.getTbuLocalChargeRateLine4Datas = function($, taskContext, args){
  logmsg("===============getTbuLocalChargeRateLine4Datas==============start===========")
  var selectSql = "select * from tri_local_charge_rate_line@otmoldprod";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  //预处理费率头信息
  var rateMarkSet = new java.util.HashSet();
  var rateMarkList = common.arrayList();
  var newRateData = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    rateMarkSet.add(selectDatas[i].rate_geo_gid)
  }
  var rateMarkCount = 0;
  logmsg("===========rateMarkSet.size()==========" + rateMarkSet.size());
  rateMarkSet.forEach(function(setr){
    rateMarkList.add(setr)
    rateMarkCount++;
    if (rateMarkList.length <= 1999) {
      rateMarkList.add(setr)
    }else {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际起运港港杂费").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
      rateMarkList.add(setr)
    }

    if (rateMarkCount == rateMarkSet.size()) {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际起运港港杂费").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
    }
  })
  // var newRateData = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际起运港港杂费").eq("execute_bu", "TBU").findAll();
  var newRateIdMap = common.hashMap();
  for (var i = 0; i < newRateData.length; i++) {
    var map = common.hashMap();
    map.put("id",newRateData[i].id);
    map.put("equipment_id",newRateData[i].equipment_id);
    map.put("equipment",newRateData[i].equipment);
    newRateIdMap.put(newRateData[i].rate_mark, map)
  }

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  var mdBasicRateLineInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateLineInsertMap = common.hashMap();

    // //运输工具基础数据检查
    // var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    // if (!common.isNullOrEmpty(equipment)) {
    //   if (!equipmentDataMap.get(equipment)) {
    //     selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
    //     errorList.add(selectDatas[i]);
    //     continue;
    //   }else {
    //     mdBasicRateLineInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
    //     mdBasicRateLineInsertMap.put("equipment", equipment);
    //   }
    // }

    //费率头数据检查
    if (!common.isNullOrEmpty(selectDatas[i].rate_geo_gid)) {
      if (!newRateIdMap.get(selectDatas[i].rate_geo_gid)) {
        selectDatas[i].put("error_msg", "费率头无数据：["+ selectDatas[i].rate_geo_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateLineInsertMap.put("basic_rate_id", newRateIdMap.get(selectDatas[i].rate_geo_gid).id);
        mdBasicRateLineInsertMap.put("equipment_id", newRateIdMap.get(selectDatas[i].rate_geo_gid).equipment_id);
        mdBasicRateLineInsertMap.put("equipment", newRateIdMap.get(selectDatas[i].rate_geo_gid).equipment);
      }
    }else {
      selectDatas[i].put("error_msg", "该明细数据的费率头GID信息丢失：["+ selectDatas[i].rate_geo_gid +"]");
      errorList.add(selectDatas[i]);
      continue;
    }
    mdBasicRateLineInsertMap.put("old_sys_id", selectDatas[i].id);//ID
    mdBasicRateLineInsertMap.put("cost_type", selectDatas[i].rate_item);//费用类型
    mdBasicRateLineInsertMap.put("price", selectDatas[i].price);//价格
    mdBasicRateLineInsertMap.put("currency", (selectDatas[i].currency == 'CNY' ? 'RMB' : selectDatas[i].currency));//币种
    mdBasicRateLineInsertMap.put("custom_arg1", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式1
    mdBasicRateLineInsertMap.put("pricing_method", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式
    mdBasicRateLineInsertMap.put("execute_bu", "TBU");//执行BU
    mdBasicRateLineInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateLineInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    mdBasicRateLineInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    mdBasicRateLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    mdBasicRateLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    mdBasicRateLineInsertList.add(mdBasicRateLineInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_basic_line_rate", mdBasicRateLineInsertList);
  logmsg("===============getTbuLocalChargeRateLine4Datas===============end===========")
}

//支架海运费率头
tasks.getTbuOverseaRate4Datas = function($, taskContext, args){
  logmsg("===============getTbuOverseaRate4Datas==============start===========")

  var selectSql = "select rate.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name,loc.attribute20 from tri_ocean_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = rate.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = rate.dest_location_gid";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  var selectGroupServSql = "select loc.attribute20 from tri_ocean_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.servprov_gid group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  // var selectGroupSourceAndDestLocSql = "select * from (select rate.source_location_xid as loc_xid from tri_ocean_rate@otmoldprod rate group by rate.source_location_xid UNION select rate.dest_location_xid as loc_xid from tri_ocean_rate@otmoldprod rate group by rate.dest_location_xid) order by loc_xid desc";
  var selectGroupSourceAndDestLocSql = "select * from (select (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) as loc_xid from tri_ocean_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.source_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.source_location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end) as loc_xid from tri_ocean_rate@otmoldprod rate left join location@otmoldprod loc on loc.location_gid = rate.dest_location_gid group by (case when loc.attribute5 = '交通港' then loc.location_name else rate.dest_location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  var checkLocDataMap = common.hashMap();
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

  var mdBasicRateInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateInsertMap = common.hashMap();
    //承运商数据检查
    if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
      if (!checkServDataMap.get(selectDatas[i].attribute20)) {
        selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
        mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
        mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].attribute20).carrier_code);
      }
    }
    //始发地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
      if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
        errorList.add(selectDatas[i]);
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
    }
    //目的地数据检查
    if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
      if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
        errorList.add(selectDatas[i]);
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
    }
    //运输工具数据检查
    var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    if (!common.isNullOrEmpty(equipment)) {
      if (!equipmentDataMap.get(equipment)) {
        selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
        mdBasicRateInsertMap.put("equipment", equipment);
      }
    }


    mdBasicRateInsertMap.put("rate_mark", selectDatas[i].rate_geo_gid);//标识
    mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//编号
    mdBasicRateInsertMap.put("rate_status", selectDatas[i].is_active);//激活状态
    mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
    mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期

    mdBasicRateInsertMap.put("sea_container_fees", selectDatas[i].sea_fees);//海运费单价
    if (equipment == 'AIR' || equipment == 'air') {
      mdBasicRateInsertMap.put("air_single_vote", selectDatas[i].sea_bl_fees);//空运单票费用
    }else {
      mdBasicRateInsertMap.put("sea_vote_fees", selectDatas[i].sea_bl_fees);//海运单票费用
    }

    mdBasicRateInsertMap.put("is_high_speed", selectDatas[i].is_high_speed);//是否高速
    mdBasicRateInsertMap.put("is_transit", selectDatas[i].is_transit);//是否中转
    mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
    mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
    mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
    mdBasicRateInsertMap.put("quotation_description", selectDatas[i].quotation_escription);//报价说明
    mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
    mdBasicRateInsertMap.put("execute_bu", "TBU");//执行BU(事业部)
    mdBasicRateInsertMap.put("rate_name", "国际运费(海、陆、空)");//费率大类
    mdBasicRateInsertMap.put("currency", "USD");//币种
    mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    mdBasicRateInsertList.add(mdBasicRateInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList);

  //更新时间
  // var updateDateSql = "update tri_tm_basic_rate set effective_date=effective_date+1/3,expiration_date=expiration_date+1/3 where rate_name = '国际运费(海、陆、空)' and execute_bu = 'TBU'"
  // logmsg("===========updateDateSql============" + updateDateSql);
  // $.queryService.jdbcTemplate.update(updateDateSql);
  logmsg("===============getTbuOverseaRate4Datas===============end===========")
}

//支架海运费率明细
tasks.getTbuOverseaRateLine4Datas = function($, taskContext, args){
  logmsg("===============getTbuOverseaRateLine4Datas==============start===========")
  var selectSql = "select * from tri_ocean_rate_line@otmoldprod";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  //预处理费率头信息
  var rateMarkSet = new java.util.HashSet();
  var rateMarkList = common.arrayList();
  var newRateData = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    rateMarkSet.add(selectDatas[i].rate_geo_gid)
  }
  var rateMarkCount = 0;
  logmsg("===========rateMarkSet.size()==========" + rateMarkSet.size());
  rateMarkSet.forEach(function(setr){
    rateMarkList.add(setr)
    rateMarkCount++;
    if (rateMarkList.length <= 1999) {
      rateMarkList.add(setr)
    }else {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际运费(海、陆、空)").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
      rateMarkList.add(setr)
    }

    if (rateMarkCount == rateMarkSet.size()) {
      var newRateData1 = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际运费(海、陆、空)").eq("execute_bu", "TBU").findAll();
      newRateData.addAll(newRateData1);
      newRateData1.clear()
      rateMarkList.clear()
    }
  })
  // var newRateData = $.queryService.select("tm_basic_rate").in("rate_mark", rateMarkList).eq("rate_name", "国际运费(海、陆、空)").eq("execute_bu", "TBU").findAll();
  var newRateIdMap = common.hashMap();
  for (var i = 0; i < newRateData.length; i++) {
    var map = common.hashMap();
    map.put("id",newRateData[i].id);
    map.put("equipment_id",newRateData[i].equipment_id);
    map.put("equipment",newRateData[i].equipment);
    newRateIdMap.put(newRateData[i].rate_mark, map)
  }

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  var mdBasicRateLineInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var mdBasicRateLineInsertMap = common.hashMap();

    // //运输工具基础数据检查
    // var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
    // if (!common.isNullOrEmpty(equipment)) {
    //   if (!equipmentDataMap.get(equipment)) {
    //     selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
    //     errorList.add(selectDatas[i]);
    //     continue;
    //   }else {
    //     mdBasicRateLineInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
    //     mdBasicRateLineInsertMap.put("equipment", equipment);
    //   }
    // }

    //费率头数据检查
    if (!common.isNullOrEmpty(selectDatas[i].rate_geo_gid)) {
      if (!newRateIdMap.get(selectDatas[i].rate_geo_gid)) {
        selectDatas[i].put("error_msg", "费率头无数据：["+ selectDatas[i].rate_geo_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        mdBasicRateLineInsertMap.put("basic_rate_id", newRateIdMap.get(selectDatas[i].rate_geo_gid).id);
        mdBasicRateLineInsertMap.put("equipment_id", newRateIdMap.get(selectDatas[i].rate_geo_gid).equipment_id);
        mdBasicRateLineInsertMap.put("equipment", newRateIdMap.get(selectDatas[i].rate_geo_gid).equipment);
      }
    }else {
      selectDatas[i].put("error_msg", "该明细数据的费率头GID信息丢失：["+ selectDatas[i].rate_geo_gid +"]");
      errorList.add(selectDatas[i]);
      continue;
    }
    if (selectDatas[i].rate_item == '空运费') {
      mdBasicRateLineInsertMap.put("cost_type", "空运单票费用");//费用类型
    }else if (selectDatas[i].rate_item == '海运费单价') {
      mdBasicRateLineInsertMap.put("cost_type", "海运费单价");//费用类型
    }else if (selectDatas[i].rate_item == '海运单票费用') {
      mdBasicRateLineInsertMap.put("cost_type", "海运单票费用");//费用类型
    }else {
      selectDatas[i].put("error_msg", "无效费用名称：["+ selectDatas[i].rate_item +"]");
      errorList.add(selectDatas[i]);
      continue;
    }

    mdBasicRateLineInsertMap.put("old_sys_id", selectDatas[i].id);//ID
    mdBasicRateLineInsertMap.put("price", selectDatas[i].price);//价格
    mdBasicRateLineInsertMap.put("currency", (selectDatas[i].currency == 'CNY' ? 'RMB' : selectDatas[i].currency));//币种
    mdBasicRateLineInsertMap.put("custom_arg1", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式1
    mdBasicRateLineInsertMap.put("pricing_method", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式
    mdBasicRateLineInsertMap.put("execute_bu", "TBU");//执行BU
    mdBasicRateLineInsertMap.put("data_source", "TMS4");//数据来源
    mdBasicRateLineInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    mdBasicRateLineInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    mdBasicRateLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    mdBasicRateLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    mdBasicRateLineInsertList.add(mdBasicRateLineInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_basic_line_rate", mdBasicRateLineInsertList);
  logmsg("===============getTbuOverseaRateLine4Datas===============end===========")
}

//特殊海运费率明细处理
tasks.getTbuSpecialRateLine4Datas = function($, taskContext, args){
  logmsg("===============getTbuSpecialRateLine4Datas==============start===========")
  //查询特殊海运费率明细
  var selectSql = "select rate.*,head.*, (case when sourloc.attribute5 = '交通港' then sourloc.location_name else sourloc.location_xid end) as source_name, (case when destloc.attribute5 = '交通港' then destloc.location_name else destloc.location_xid end) as dest_name,loc.attribute20 from tri_ocean_rate_line@otmoldprod rate left join tri_ocean_rate@otmoldprod head on head.rate_geo_gid = rate.rate_geo_gid left join location@otmoldprod loc on loc.location_gid = head.servprov_gid left join location@otmoldprod sourloc on sourloc.location_gid = head.source_location_gid left join location@otmoldprod destloc on destloc.location_gid = head.dest_location_gid where rate.rate_item in ('内陆运费','空运提货费','起运港单票费用','目的港单票费用','目的港单柜费用') and rate.rate_geo_gid not like 'TRINA.无锡中外运%' and rate.rate_geo_gid not like 'TRINA.诺得%'";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);

  var selectGroupServSql = "select loc.attribute20 from tri_ocean_rate_line@otmoldprod rate left join tri_ocean_rate@otmoldprod head on head.rate_geo_gid = rate.rate_geo_gid left join location@otmoldprod loc on loc.location_gid = head.servprov_gid where rate.rate_item in ('内陆运费','空运提货费','起运港单票费用','目的港单票费用','目的港单柜费用') and rate.rate_geo_gid not like 'TRINA.无锡中外运%' and rate.rate_geo_gid not like 'TRINA.诺得%' group by loc.attribute20";
  logmsg("=========selectGroupServSql=========" + selectGroupServSql)
  var selectGroupServDatas = $.queryService.jdbcTemplate.queryForList(selectGroupServSql);

  var selectGroupSourceAndDestLocSql = "select * from (select (case when loc.attribute5 = '交通港' then loc.location_name else head.source_location_xid end) as loc_xid from tri_ocean_rate_line@otmoldprod rate left join tri_ocean_rate@otmoldprod head on head.rate_geo_gid = rate.rate_geo_gid left join location@otmoldprod loc on loc.location_gid = head.source_location_gid where rate.rate_item in ('内陆运费','空运提货费','起运港单票费用','目的港单票费用','目的港单柜费用') and rate.rate_geo_gid not like 'TRINA.无锡中外运%' and rate.rate_geo_gid not like 'TRINA.诺得%' group by (case when loc.attribute5 = '交通港' then loc.location_name else head.source_location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else head.dest_location_xid end) as loc_xid from tri_ocean_rate_line@otmoldprod rate left join tri_ocean_rate@otmoldprod head on head.rate_geo_gid = rate.rate_geo_gid left join location@otmoldprod loc on loc.location_gid = head.dest_location_gid where rate.rate_item in ('内陆运费','空运提货费','起运港单票费用','目的港单票费用','目的港单柜费用') and rate.rate_geo_gid not like 'TRINA.无锡中外运%' and rate.rate_geo_gid not like 'TRINA.诺得%' group by (case when loc.attribute5 = '交通港' then loc.location_name else head.dest_location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  //预获取运输工具基础数据
  var equipmentDataList = $.queryService.select("md_equipment").findAll();
  var equipmentDataMap = common.hashMap();
  for (var i = 0; i < equipmentDataList.length; i++) {
    equipmentDataMap.put(equipmentDataList[i].code, equipmentDataList[i].id);
  }

  var checkLocDataMap = common.hashMap();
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

  //分类
  var rateHeadGroupMap = common.hashMap();
  var mdBasicRateInsertList = common.arrayList();
  var mdBasicRateLineInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    logmsg("==========selectDatas[i]=========" + selectDatas[i]);
    var rate_mark = '';
    if (selectDatas[i].rate_item == '内陆运费' || selectDatas[i].rate_item == '空运提货费') {
      logmsg("==========selectDatas[i].rate_item=========" + selectDatas[i].rate_item);
      //拖车费率
      rate_mark = '拖车-' + selectDatas[i].rate_geo_gid;
      if (!rateHeadGroupMap.get(rate_mark)) {
        //处理头
        var mdBasicRateInsertMap = common.hashMap();
        //承运商数据检查
        if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
          if (!checkServDataMap.get(selectDatas[i].attribute20)) {
            selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
            mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
            mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].attribute20).carrier_code);
          }
        }
        //始发地数据检查-赋值至起运港字段
        if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
          if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
            selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicRateInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
            mdBasicRateInsertMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
            // mdBasicRateInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
            // mdBasicRateInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
            // mdBasicRateInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
            // mdBasicRateInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
            // mdBasicRateInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
          }
        }
        // //目的地数据检查-海运费拆拖车费率，不处理目的港信息
        // if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
        //   if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
        //     selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
        //     errorList.add(selectDatas[i]);
        //     continue;
        //   }else {
        //     mdBasicRateInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
        //     mdBasicRateInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
        //     mdBasicRateInsertMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
        //     mdBasicRateInsertMap.put("dest_location_district", checkLocDataMap.get(selectDatas[i].dest_name).md_location_district);
        //     mdBasicRateInsertMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
        //     mdBasicRateInsertMap.put("port_of_source_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
        //     mdBasicRateInsertMap.put("port_of_source_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
        //   }
        // }

        //多式联运转化
        mdBasicRateInsertMap.put("rate_mark", rate_mark);//标识
        mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//编号
        mdBasicRateInsertMap.put("rate_status", selectDatas[i].is_active);//激活状态
        mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
        mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期

        var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
        if (!common.isNullOrEmpty(equipment)) {
          if (!equipmentDataMap.get(equipment)) {
            selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
            errorList.add(selectDatas[i]);
            continue;
          }
        }

        if (equipment == 'AIR') {
          mdBasicRateInsertMap.put("air", selectDatas[i].get("air_lcl_fees"));//AIR-空运
        }else if (equipment == 'LCL') {
          mdBasicRateInsertMap.put("lcl", selectDatas[i].get("air_lcl_fees"));//LCL-拼柜
        }

        mdBasicRateInsertMap.put("is_high_speed", selectDatas[i].is_high_speed);//是否高速
        mdBasicRateInsertMap.put("is_transit", selectDatas[i].is_transit);//是否中转
        mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
        mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
        mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
        mdBasicRateInsertMap.put("quotation_description", selectDatas[i].quotation_escription);//报价说明
        mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
        mdBasicRateInsertMap.put("multimodal_transport", "road");//多式联运-空运、拼柜直接全称陆运
        mdBasicRateInsertMap.put("execute_bu", "TBU");//执行BU(事业部)
        mdBasicRateInsertMap.put("rate_name", "国际拖车费率");//费率大类
        mdBasicRateInsertMap.put("currency", "RMB");//币种
        mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
        mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
        mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
        mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
        mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
        mdBasicRateInsertList.add(mdBasicRateInsertMap);
        rateHeadGroupMap.put(rate_mark, rate_mark);
      }
      //处理明细
      var mdBasicRateLineInsertMap = common.hashMap();

      //运输工具基础数据检查
      var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
      if (!common.isNullOrEmpty(equipment)) {
        if (!equipmentDataMap.get(equipment)) {
          selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          mdBasicRateLineInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
          mdBasicRateLineInsertMap.put("equipment", equipment);
        }
      }
      mdBasicRateLineInsertMap.put("old_sys_id", selectDatas[i].id);//ID
      mdBasicRateLineInsertMap.put("rate_mark", rate_mark);//标识
      mdBasicRateLineInsertMap.put("cost_type", "内陆运费");//费用类型
      mdBasicRateLineInsertMap.put("price", selectDatas[i].price);//价格
      mdBasicRateLineInsertMap.put("currency", (selectDatas[i].currency == 'CNY' ? 'RMB' : selectDatas[i].currency));//币种
      mdBasicRateLineInsertMap.put("custom_arg1", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按车"));//计价方式1
      mdBasicRateLineInsertMap.put("pricing_method", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按车"));//计价方式
      mdBasicRateLineInsertMap.put("execute_bu", "TBU");//执行BU
      mdBasicRateLineInsertMap.put("data_source", "TMS4");//数据来源
      mdBasicRateLineInsertList.add(mdBasicRateLineInsertMap);
      // if (!rateHeadGroupMap.get(rate_mark)) {
      //   var list = common.arrayList();
      //   list.add(mdBasicRateLineInsertMap);
      //   rateHeadGroupMap.put(rate_mark, list);
      // }else {
      //   rateHeadGroupMap.get(rate_mark).add(mdBasicRateLineInsertMap);
      // }
    }else if (selectDatas[i].rate_item == '起运港单票费用') {
      logmsg("==========selectDatas[i].rate_item=========" + selectDatas[i].rate_item);
      //localCharge费率
      rate_mark = 'localCharge-' + selectDatas[i].rate_geo_gid;
      if (!rateHeadGroupMap.get(rate_mark)) {
        //处理头
        var mdBasicRateInsertMap = common.hashMap();
        //承运商数据检查
        if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
          if (!checkServDataMap.get(selectDatas[i].attribute20)) {
            selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
            mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
            mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].attribute20).carrier_code);
          }
        }
        //始发地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
          if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
            selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
            errorList.add(selectDatas[i]);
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
        }
        //目的地数据检查
        if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
          if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
            selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
            errorList.add(selectDatas[i]);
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
        }
        //运输工具数据检查
        var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
        if (!common.isNullOrEmpty(equipment)) {
          if (!equipmentDataMap.get(equipment)) {
            selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicRateInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
            mdBasicRateInsertMap.put("equipment", equipment);
          }
        }


        mdBasicRateInsertMap.put("rate_mark", rate_mark);//标识
        mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//编号
        mdBasicRateInsertMap.put("rate_status", selectDatas[i].is_active);//激活状态
        mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
        mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期

        mdBasicRateInsertMap.put("per_container_fees", selectDatas[i].pol_per_container);//起运港单柜费用
        mdBasicRateInsertMap.put("per_vote_fees", selectDatas[i].pol_per_bl);//起运港单票费用

        mdBasicRateInsertMap.put("is_high_speed", selectDatas[i].is_high_speed);//是否高速
        mdBasicRateInsertMap.put("is_transit", selectDatas[i].is_transit);//是否中转
        mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
        mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
        mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
        mdBasicRateInsertMap.put("quotation_description", selectDatas[i].quotation_escription);//报价说明
        mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
        mdBasicRateInsertMap.put("execute_bu", "TBU");//执行BU(事业部)
        mdBasicRateInsertMap.put("rate_name", "国际起运港港杂费");//费率大类
        mdBasicRateInsertMap.put("currency", "RMB");//币种
        mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
        mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
        mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
        mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
        mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
        mdBasicRateInsertList.add(mdBasicRateInsertMap);
        rateHeadGroupMap.put(rate_mark, rate_mark);
      }
      //处理明细
      var mdBasicRateLineInsertMap = common.hashMap();
      mdBasicRateLineInsertMap.put("old_sys_id", selectDatas[i].id);//ID
      mdBasicRateLineInsertMap.put("rate_mark", rate_mark);//标识
      mdBasicRateLineInsertMap.put("cost_type", selectDatas[i].rate_item);//费用类型
      mdBasicRateLineInsertMap.put("price", selectDatas[i].price);//价格
      mdBasicRateLineInsertMap.put("currency", (selectDatas[i].currency == 'CNY' ? 'RMB' : selectDatas[i].currency));//币种
      mdBasicRateLineInsertMap.put("custom_arg1", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式1
      mdBasicRateLineInsertMap.put("pricing_method", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式
      mdBasicRateLineInsertMap.put("execute_bu", "TBU");//执行BU
      mdBasicRateLineInsertMap.put("data_source", "TMS4");//数据来源
      mdBasicRateLineInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      mdBasicRateLineInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
      mdBasicRateLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      mdBasicRateLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      mdBasicRateLineInsertList.add(mdBasicRateLineInsertMap);
      // if (!rateHeadGroupMap.get(rate_mark)) {
      //   var list = common.arrayList();
      //   list.add(mdBasicRateLineInsertMap);
      //   rateHeadGroupMap.put(rate_mark, list);
      // }else {
      //   rateHeadGroupMap.get(rate_mark).add(mdBasicRateLineInsertMap);
      // }
    }else if (selectDatas[i].rate_item == '目的港单票费用' || selectDatas[i].rate_item == '目的港单柜费用') {
      logmsg("==========selectDatas[i].rate_item=========" + selectDatas[i].rate_item);
      //目的段费率
      rate_mark = '目的段-' + selectDatas[i].rate_geo_gid;
      if (!rateHeadGroupMap.get(rate_mark)) {
        //处理头
        var mdBasicRateInsertMap = common.hashMap();
        //承运商数据检查
        if (!common.isNullOrEmpty(selectDatas[i].attribute20)) {
          if (!checkServDataMap.get(selectDatas[i].attribute20)) {
            selectDatas[i].put("error_msg", "承运商无数据：["+ selectDatas[i].servprov_gid +"]+["+ selectDatas[i].attribute20 +"]")
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicRateInsertMap.put("carrier_id", checkServDataMap.get(selectDatas[i].attribute20).carrier_id);
            mdBasicRateInsertMap.put("carrier", checkServDataMap.get(selectDatas[i].attribute20).carrier);
            mdBasicRateInsertMap.put("carrier_code", checkServDataMap.get(selectDatas[i].attribute20).carrier_code);
          }
        }
        // //始发地数据检查-海运拆目的段不处理始发地
        // if (!common.isNullOrEmpty(selectDatas[i].source_name)) {
        //   if (!checkLocDataMap.get(selectDatas[i].source_name) || checkLocDataMap.get(selectDatas[i].source_name) == 'noMdLocData') {
        //     selectDatas[i].put("error_msg", "始发地无数据：["+ selectDatas[i].source_name +"]");
        //     errorList.add(selectDatas[i]);
        //     continue;
        //   }else {
        //     mdBasicRateInsertMap.put("source_location_id", checkLocDataMap.get(selectDatas[i].source_name).md_location_id);
        //     mdBasicRateInsertMap.put("source_location_name", checkLocDataMap.get(selectDatas[i].source_name).md_location_name);
        //     mdBasicRateInsertMap.put("source_location_city", checkLocDataMap.get(selectDatas[i].source_name).md_location_city);
        //     mdBasicRateInsertMap.put("source_location_district", checkLocDataMap.get(selectDatas[i].source_name).md_location_district);
        //     mdBasicRateInsertMap.put("source_location_country", checkLocDataMap.get(selectDatas[i].source_name).md_location_country);
        //   }
        // }
        //目的地数据检查-目的港赋值目的港
        if (!common.isNullOrEmpty(selectDatas[i].dest_name)) {
          if (!checkLocDataMap.get(selectDatas[i].dest_name) || checkLocDataMap.get(selectDatas[i].dest_name) == 'noMdLocData') {
            selectDatas[i].put("error_msg", "目的地无数据：["+ selectDatas[i].dest_name +"]");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            // mdBasicRateInsertMap.put("dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
            // mdBasicRateInsertMap.put("dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
            // mdBasicRateInsertMap.put("dest_location_city", checkLocDataMap.get(selectDatas[i].dest_name).md_location_city);
            // mdBasicRateInsertMap.put("dest_location_district", checkLocDataMap.get(selectDatas[i].dest_name).md_location_district);
            // mdBasicRateInsertMap.put("dest_location_country", checkLocDataMap.get(selectDatas[i].dest_name).md_location_country);
            mdBasicRateInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].dest_name).md_location_id);
            mdBasicRateInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].dest_name).md_location_name);
          }
        }
        //运输工具数据检查
        var equipment = common.isNullOrEmpty(selectDatas[i].equipment_group_xid) ? (common.isNullOrEmpty(selectDatas[i].equipment_group_gid) ? '' : selectDatas[i].equipment_group_gid.toString.replace("TRINA.", "")) : selectDatas[i].equipment_group_xid;
        if (!common.isNullOrEmpty(equipment)) {
          if (!equipmentDataMap.get(equipment)) {
            selectDatas[i].put("error_msg", "运输工具无数据：["+ equipment +"]");
            errorList.add(selectDatas[i]);
            continue;
          }else {
            mdBasicRateInsertMap.put("equipment_id", equipmentDataMap.get(equipment));
            mdBasicRateInsertMap.put("equipment", equipment);
          }
        }


        mdBasicRateInsertMap.put("rate_mark", rate_mark);//标识
        mdBasicRateInsertMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);//编号
        mdBasicRateInsertMap.put("rate_status", selectDatas[i].is_active);//激活状态
        mdBasicRateInsertMap.put("effective_date", selectDatas[i].effective_date);//生效日期
        mdBasicRateInsertMap.put("expiration_date", selectDatas[i].expiration_date);//失效日期

        mdBasicRateInsertMap.put("dest_per_container", selectDatas[i].pod_per_container);//目的港单柜费用
        mdBasicRateInsertMap.put("dest_per_bl", selectDatas[i].pod_per_bl);//目的港单票费用

        mdBasicRateInsertMap.put("is_high_speed", selectDatas[i].is_high_speed);//是否高速
        mdBasicRateInsertMap.put("is_transit", selectDatas[i].is_transit);//是否中转
        mdBasicRateInsertMap.put("goods_description", selectDatas[i].goods_description);//货物说明
        mdBasicRateInsertMap.put("goods_unit", selectDatas[i].goods_unit);//单位
        mdBasicRateInsertMap.put("number", selectDatas[i].number);//需求数量
        mdBasicRateInsertMap.put("quotation_description", selectDatas[i].quotation_escription);//报价说明
        mdBasicRateInsertMap.put("remark", selectDatas[i].remark);//备注
        mdBasicRateInsertMap.put("execute_bu", "TBU");//执行BU(事业部)
        mdBasicRateInsertMap.put("rate_name", "国际目的港费用");//费率大类
        mdBasicRateInsertMap.put("currency", "USD");//币种
        mdBasicRateInsertMap.put("data_source", "TMS4");//数据来源
        mdBasicRateInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
        mdBasicRateInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
        mdBasicRateInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
        mdBasicRateInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
        mdBasicRateInsertList.add(mdBasicRateInsertMap);
        rateHeadGroupMap.put(rate_mark, rate_mark);
      }

      //处理明细数据
      var mdBasicRateLineInsertMap = common.hashMap();
      mdBasicRateLineInsertMap.put("rate_mark", rate_mark);//标识
      mdBasicRateLineInsertMap.put("old_sys_id", selectDatas[i].id);//ID
      mdBasicRateLineInsertMap.put("cost_type", selectDatas[i].rate_item);//费用类型
      mdBasicRateLineInsertMap.put("price", selectDatas[i].price);//价格
      mdBasicRateLineInsertMap.put("currency", (selectDatas[i].currency == 'CNY' ? 'RMB' : selectDatas[i].currency));//币种
      mdBasicRateLineInsertMap.put("custom_arg1", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式1
      mdBasicRateLineInsertMap.put("pricing_method", (selectDatas[i].is_rate_bs == '1' ? '按票' : "按柜"));//计价方式
      mdBasicRateLineInsertMap.put("execute_bu", "TBU");//执行BU
      mdBasicRateLineInsertMap.put("data_source", "TMS4");//数据来源
      mdBasicRateLineInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      mdBasicRateLineInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
      mdBasicRateLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      mdBasicRateLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      mdBasicRateLineInsertList.add(mdBasicRateLineInsertMap);
      // if (!rateHeadGroupMap.get(rate_mark)) {
      //   var list = common.arrayList();
      //   list.add(mdBasicRateLineInsertMap);
      //   rateHeadGroupMap.put(rate_mark, list);
      // }else {
      //   rateHeadGroupMap.get(rate_mark).add(mdBasicRateLineInsertMap);
      // }
    }
    if (i <= 50) {
      logmsg("======1111=====mdBasicRateInsertList.length============" + mdBasicRateInsertList.length);
      logmsg("======2222=====mdBasicRateLineInsertList.length============" + mdBasicRateLineInsertList.length);
      logmsg("======3333=====mdBasicRateInsertList============" + mdBasicRateInsertList);
    }
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  var set = new java.util.HashSet();
  for (var i = 0; i < mdBasicRateInsertList.length; i++) {
    set.add(mdBasicRateInsertList[i])
  }
  var mdBasicRateInsertList1 = common.arrayList();
  set.forEach(function(setr){
    mdBasicRateInsertList1.add(setr)
  })
  logmsg("===========mdBasicRateInsertList.length============" + mdBasicRateInsertList.length);
  logmsg("===========mdBasicRateInsertList1.length============" + mdBasicRateInsertList1.length);
  $.queryService.batchInsert("tm_basic_rate", mdBasicRateInsertList1);
  logmsg("===========tm_basic_rate插表结束============");

  //处理明细插表
  var rateHeadIdMap = common.hashMap();
  for (var i = 0; i < mdBasicRateInsertList1.length; i++) {
    var map = common.hashMap();
    map.put("id",mdBasicRateInsertList1[i].id)
    map.put("equipment_id",mdBasicRateInsertList1[i].equipment_id)
    map.put("equipment",mdBasicRateInsertList1[i].equipment)
    rateHeadIdMap.put(mdBasicRateInsertList1[i].rate_mark, map);
  }
  for (var i = 0; i < mdBasicRateLineInsertList.length; i++) {
    mdBasicRateLineInsertList[i].put("basic_rate_id", rateHeadIdMap.get(mdBasicRateLineInsertList[i].rate_mark).id);
    if (!common.isNullOrEmpty(mdBasicRateLineInsertList[i].equipment_id) || !common.isNullOrEmpty(mdBasicRateLineInsertList[i].equipment)) {
      mdBasicRateLineInsertList[i].put("equipment_id", rateHeadIdMap.get(mdBasicRateLineInsertList[i].rate_mark).equipment_id);
      mdBasicRateLineInsertList[i].put("equipment", rateHeadIdMap.get(mdBasicRateLineInsertList[i].rate_mark).equipment);
    }
  }
  logmsg("===========mdBasicRateLineInsertList.length============" + mdBasicRateLineInsertList.length);
  $.queryService.batchInsert("tm_basic_line_rate", mdBasicRateLineInsertList);
  logmsg("===============getTbuSpecialRateLine4Datas===============end============")
}
