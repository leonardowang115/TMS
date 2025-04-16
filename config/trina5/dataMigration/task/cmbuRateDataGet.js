function logmsg(msg) {
    common.getLogger("**********cmbuRateDataGet.js**********").info(msg);
}

//获取组件国内运输费率头表数据进中间表
tasks.getCmbuInlandRate4Datas2MiddleTable = function($, taskContext, args){
  logmsg("===============getCmbuRate4Datas2MiddleTable==============start===========")

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from "
    +"(select rg.rate_geo_gid as rate_geo_gid, "
    +"rg.rate_geo_xid as rate_geo_xid, "
    +"rg.effective_date as effective_date, "
    +"rg.expiration_date as expiration_date, "
    +"rg.is_active as is_active, "
    +"rg.rate_geo_seq as rate_geo_seq, "
    +"rg.rate_geo_desc as rate_geo_desc, "
    +"rg.attribute10 as attribute10, "//备注
    +"rg.attribute11 as attribute11, "//唯一标识
    +"rg.attribute17 as attribute17, "//是否高速中转
    +"rg.attribute18 as attribute18, "//版本
    +"rg.attribute20 as attribute20, "//导入类型
    +"rg.attribute_number1 as attribute_number1, "//车型4M2平板
    +"rg.attribute_number2 as attribute_number2, "//车型6M8平板
    +"rg.attribute_number3 as attribute_number3, "//车型9M6平板
    +"rg.attribute_number4 as attribute_number4, "//车型13M平板
    +"rg.attribute_number5 as attribute_number5, "//车型17M5平板
    +"rg.attribute_number6 as attribute_number6, "//车型13M厢车
    +"rg.attribute_number7 as attribute_number7, "//车型9M6厢车
    +"rg.attribute_number8 as attribute_number8, "//车型6M8厢车
    +"rg.attribute_number9 as attribute_number9, "//车型4M2厢车
    +"rg.attribute_number10 as attribute_number10, "//车型6M8飞翼
    +"rg.attribute1 as attribute1, "//车型9M6飞翼
    +"rg.attribute2 as attribute2, "//车型13M飞翼
    +"rg.attribute3 as attribute3, "//车型配载
    +"rg.attribute4 as attribute4, "//车型17M5飞翼
    +"rg.attribute6 as attribute6, "//车型13M75平板
    +"rg.attribute7 as attribute7, "//车型17M5厢车
    +"rg.attribute8 as attribute8, "//车型16M5飞翼
    +"rg.attribute16 as attribute16, "//车型16M5厢车
    +"rg.attribute5 as attribute5, "//车型按托
    +"rg.attribute12 as attribute12, "//按托车型
    +"rg.insert_date as insert_date, "//insert_date
    +"rg.update_date as update_date, "//update_date
    +"rg.insert_user as insert_user, "//insert_user
    +"rg.update_user as update_user, "//update_user
    +"ro.servprov_gid as servprov_gid, "
    +"ro.currency_gid as currency_gid, "
    +"lane.source_geo_hierarchy_gid as source_geo_hierarchy_gid, "
    +"lane.source_location_gid as source_location_gid, "
    +"lane.source_city as source_city, "
    +"lane.source_province_code as source_province_code, "
    +"lane.source_country_code3_gid as source_country_code3_gid, "
    +"lane.source_postal_code as source_postal_code, "
    +"lane.dest_geo_hierarchy_gid as dest_geo_hierarchy_gid, "
    +"lane.dest_location_gid as dest_location_gid, "
    +"lane.dest_city as dest_city, "
    +"lane.dest_province_code as dest_province_code, "
    +"lane.dest_country_code3_gid as dest_country_code3_gid, "
    +"lane.dest_postal_code as dest_postal_code "
    +"from rate_geo@otmoldprod rg "
    +"left join rate_offering@otmoldprod ro "
    +"on rg.rate_offering_gid = ro.rate_offering_gid "
    +"left join x_lane@otmoldprod lane "
    +"on rg.x_lane_gid = lane.x_lane_gid "
    +"where rg.attribute20 in ('国内询价','国内招标','国内大表格点-点','国内大表格城市-城市') "
    +"order by rg.insert_date) a "
    +"where rownum <= "+ (countt+1)*100000 +")"
    +"where rn > "+ countt*100000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    var insertDataList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var insertDataMap = common.hashMap();
      insertDataMap.put("rate_geo_gid", selectDatas[i].rate_geo_gid);
      insertDataMap.put("rate_geo_xid", selectDatas[i].rate_geo_xid);
      insertDataMap.put("effective_date", selectDatas[i].effective_date);
      insertDataMap.put("expiration_date", selectDatas[i].expiration_date);
      insertDataMap.put("is_active", selectDatas[i].is_active);
      insertDataMap.put("rate_geo_seq", selectDatas[i].rate_geo_seq);
      insertDataMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);
      insertDataMap.put("attribute10", selectDatas[i].attribute10);
      insertDataMap.put("attribute11", selectDatas[i].attribute11);
      insertDataMap.put("attribute17", selectDatas[i].attribute17);
      insertDataMap.put("attribute18", selectDatas[i].attribute18);
      insertDataMap.put("attribute20", selectDatas[i].attribute20);
      insertDataMap.put("attribute_number1", selectDatas[i].attribute_number1);
      insertDataMap.put("attribute_number2", selectDatas[i].attribute_number2);
      insertDataMap.put("attribute_number3", selectDatas[i].attribute_number3);
      insertDataMap.put("attribute_number4", selectDatas[i].attribute_number4);
      insertDataMap.put("attribute_number5", selectDatas[i].attribute_number5);
      insertDataMap.put("attribute_number6", selectDatas[i].attribute_number6);
      insertDataMap.put("attribute_number7", selectDatas[i].attribute_number7);
      insertDataMap.put("attribute_number8", selectDatas[i].attribute_number8);
      insertDataMap.put("attribute_number9", selectDatas[i].attribute_number9);
      insertDataMap.put("attribute_number10", selectDatas[i].attribute_number10);
      insertDataMap.put("attribute1", selectDatas[i].attribute1);
      insertDataMap.put("attribute2", selectDatas[i].attribute2);
      insertDataMap.put("attribute3", selectDatas[i].attribute3);
      insertDataMap.put("attribute4", selectDatas[i].attribute4);
      insertDataMap.put("attribute6", selectDatas[i].attribute6);
      insertDataMap.put("attribute7", selectDatas[i].attribute7);
      insertDataMap.put("attribute8", selectDatas[i].attribute8);
      insertDataMap.put("attribute16", selectDatas[i].attribute16);
      insertDataMap.put("attribute5", selectDatas[i].attribute5);
      insertDataMap.put("attribute12", selectDatas[i].attribute12);
      insertDataMap.put("servprov_gid", selectDatas[i].servprov_gid);
      insertDataMap.put("currency_gid", selectDatas[i].currency_gid);
      insertDataMap.put("source_geo_hierarchy_gid", selectDatas[i].source_geo_hierarchy_gid);
      insertDataMap.put("source_location_gid", selectDatas[i].source_location_gid);
      insertDataMap.put("source_city", selectDatas[i].source_city);
      insertDataMap.put("source_province_code", selectDatas[i].source_province_code);
      insertDataMap.put("source_country_code3_gid", selectDatas[i].source_country_code3_gid);
      insertDataMap.put("source_postal_code", selectDatas[i].source_postal_code);
      insertDataMap.put("dest_geo_hierarchy_gid", selectDatas[i].dest_geo_hierarchy_gid);
      insertDataMap.put("dest_location_gid", selectDatas[i].dest_location_gid);
      insertDataMap.put("dest_city", selectDatas[i].dest_city);
      insertDataMap.put("dest_province_code", selectDatas[i].dest_province_code);
      insertDataMap.put("dest_country_code3_gid", selectDatas[i].dest_country_code3_gid);
      insertDataMap.put("dest_postal_code", selectDatas[i].dest_postal_code);
      insertDataMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      insertDataMap.put("update_date4",selectDatas[i].update_date);//更新日期
      insertDataMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      insertDataMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        $.queryService.batchInsert("cmbu_inland_rate_middle", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        $.queryService.batchInsert("cmbu_inland_rate_middle", insertDataList);
      }
    }
    countt++;
    if (selectDatas.length < 100000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuRate4Datas2MiddleTable===============end============")
}

//获取组件海外国内陆运标准费率头表数据进中间表
tasks.getCmbuOverseaInlandRate4Datas2MiddleTable = function($, taskContext, args){
  logmsg("===============getCmbuOverseaInlandRate4Datas2MiddleTable==============start===========")

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from "
    +"(select rg.rate_geo_gid as rate_geo_gid, "
    +"rg.rate_geo_xid as rate_geo_xid, "
    +"rg.effective_date as effective_date, "
    +"rg.expiration_date as expiration_date, "
    +"rg.is_active as is_active, "
    +"rg.rate_geo_seq as rate_geo_seq, "
    +"rg.rate_geo_desc as rate_geo_desc, "
    +"rg.attribute10 as attribute10, "//备注
    +"rg.attribute11 as attribute11, "//唯一标识
    +"rg.attribute17 as attribute17, "//是否高速中转
    +"rg.attribute18 as attribute18, "//版本
    +"rg.attribute19 as attribute19, "//箱型车型
    +"rg.attribute20 as attribute20, "//导入类型
    +"rg.attribute_number1 as attribute_number1, "//内陆运费
    +"rg.attribute_number2 as attribute_number2, "//THC
    +"rg.attribute_number3 as attribute_number3, "//订舱费
    +"rg.attribute_number4 as attribute_number4, "//封志
    +"rg.attribute_number5 as attribute_number5, "//VGM
    +"rg.attribute_number6 as attribute_number6, "//港建费
    +"rg.attribute_number7 as attribute_number7, "//场站费
    +"rg.attribute_number8 as attribute_number8, "//安保费
    +"rg.attribute_number9 as attribute_number9, "//文件
    +"rg.attribute_number10 as attribute_number10, "//报关费
    +"rg.attribute1 as attribute1, "//舱单费
    +"rg.attribute2 as attribute2, "//数据传输费
    +"rg.attribute3 as attribute3, "//设备管理费
    +"rg.insert_date as insert_date, "//insert_date
    +"rg.update_date as update_date, "//update_date
    +"rg.insert_user as insert_user, "//insert_user
    +"rg.update_user as update_user, "//update_user
    +"ro.servprov_gid as servprov_gid, "
    +"ro.currency_gid as currency_gid, "
    +"lane.source_geo_hierarchy_gid as source_geo_hierarchy_gid, "
    +"lane.source_location_gid as source_location_gid, "
    +"lane.source_city as source_city, "
    +"lane.source_province_code as source_province_code, "
    +"lane.source_country_code3_gid as source_country_code3_gid, "
    +"lane.source_postal_code as source_postal_code, "
    +"lane.dest_geo_hierarchy_gid as dest_geo_hierarchy_gid, "
    +"lane.dest_location_gid as dest_location_gid, "
    +"lane.dest_city as dest_city, "
    +"lane.dest_province_code as dest_province_code, "
    +"lane.dest_country_code3_gid as dest_country_code3_gid, "
    +"lane.dest_postal_code as dest_postal_code "
    +"from rate_geo@otmoldprod rg "
    +"left join rate_offering@otmoldprod ro "
    +"on rg.rate_offering_gid = ro.rate_offering_gid "
    +"left join x_lane@otmoldprod lane "
    +"on rg.x_lane_gid = lane.x_lane_gid "
    +"where rg.attribute20 = '海外国内陆运标准费率' "
    +"order by rg.insert_date desc) a "
    +"where rownum <= "+ (countt+1)*100000 +")"
    +"where rn > "+ countt*100000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    var insertDataList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var insertDataMap = common.hashMap();
      insertDataMap.put("rate_geo_gid", selectDatas[i].rate_geo_gid);
      insertDataMap.put("rate_geo_xid", selectDatas[i].rate_geo_xid);
      insertDataMap.put("effective_date", selectDatas[i].effective_date);
      insertDataMap.put("expiration_date", selectDatas[i].expiration_date);
      insertDataMap.put("is_active", selectDatas[i].is_active);
      insertDataMap.put("rate_geo_seq", selectDatas[i].rate_geo_seq);
      insertDataMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);
      insertDataMap.put("attribute10", selectDatas[i].attribute10);//备注
      insertDataMap.put("attribute11", selectDatas[i].attribute11);//唯一标识
      insertDataMap.put("attribute17", selectDatas[i].attribute17);//是否高速中转
      insertDataMap.put("attribute18", selectDatas[i].attribute18);//版本
      insertDataMap.put("attribute19", selectDatas[i].attribute19);//箱型车型
      insertDataMap.put("attribute20", selectDatas[i].attribute20);//导入类型
      insertDataMap.put("attribute_number1", selectDatas[i].attribute_number1);//内陆运费
      insertDataMap.put("attribute_number2", selectDatas[i].attribute_number2);//THC
      insertDataMap.put("attribute_number3", selectDatas[i].attribute_number3);//订舱费
      insertDataMap.put("attribute_number4", selectDatas[i].attribute_number4);//封志
      insertDataMap.put("attribute_number5", selectDatas[i].attribute_number5);//VGM
      insertDataMap.put("attribute_number6", selectDatas[i].attribute_number6);//港建费
      insertDataMap.put("attribute_number7", selectDatas[i].attribute_number7);//场站费
      insertDataMap.put("attribute_number8", selectDatas[i].attribute_number8);//安保费
      insertDataMap.put("attribute_number9", selectDatas[i].attribute_number9);//文件
      insertDataMap.put("attribute_number10", selectDatas[i].attribute_number10);//报关费
      insertDataMap.put("attribute1", selectDatas[i].attribute1);//舱单费
      insertDataMap.put("attribute2", selectDatas[i].attribute2);//数据传输费
      insertDataMap.put("attribute3", selectDatas[i].attribute3);//设备管理费
      insertDataMap.put("servprov_gid", selectDatas[i].servprov_gid);
      insertDataMap.put("currency_gid", selectDatas[i].currency_gid);
      insertDataMap.put("source_geo_hierarchy_gid", selectDatas[i].source_geo_hierarchy_gid);
      insertDataMap.put("source_location_gid", selectDatas[i].source_location_gid);
      insertDataMap.put("source_city", selectDatas[i].source_city);
      insertDataMap.put("source_province_code", selectDatas[i].source_province_code);
      insertDataMap.put("source_country_code3_gid", selectDatas[i].source_country_code3_gid);
      insertDataMap.put("source_postal_code", selectDatas[i].source_postal_code);
      insertDataMap.put("dest_geo_hierarchy_gid", selectDatas[i].dest_geo_hierarchy_gid);
      insertDataMap.put("dest_location_gid", selectDatas[i].dest_location_gid);
      insertDataMap.put("dest_city", selectDatas[i].dest_city);
      insertDataMap.put("dest_province_code", selectDatas[i].dest_province_code);
      insertDataMap.put("dest_country_code3_gid", selectDatas[i].dest_country_code3_gid);
      insertDataMap.put("dest_postal_code", selectDatas[i].dest_postal_code);
      insertDataMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      insertDataMap.put("update_date4",selectDatas[i].update_date);//更新日期
      insertDataMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      insertDataMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      // insertDataList.add(insertDataMap);

      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        $.queryService.batchInsert("cmbu_oversea_inland_middle", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        $.queryService.batchInsert("cmbu_oversea_inland_middle", insertDataList);
      }
    }
    // $.queryService.batchInsert("cmbu_oversea_inland_middle", insertDataList);
    countt++;
    if (selectDatas.length < 100000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuOverseaInlandRate4Datas2MiddleTable===============end============")
}

//获取组件海外费率头表数据进中间表
tasks.getCmbuOverseaRate4Datas2MiddleTable = function($, taskContext, args){
  logmsg("===============getCmbuOverseaRate4Datas2MiddleTable==============start===========")

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from "
                      +"(select rg.rate_geo_gid as rate_geo_gid, "
                      +"rg1.rate_geo_gid as rate_geo_gid1 , "
                      +"rg.rate_geo_xid as rate_geo_xid, "
                      +"rg.effective_date as effective_date, "
                      +"rg.expiration_date as expiration_date, "
                      +"rg.is_active as is_active, "
                      +"rg.rate_geo_seq as rate_geo_seq, "
                      +"rg.rate_geo_desc as rate_geo_desc, "
                      +"rg.attribute10 as attribute10, "//备注,
                      +"rg.attribute11 as attribute11, "//唯一标识,
                      +"rg.attribute12 as attribute12, "//船公司,
                      +"rg.attribute13 as attribute13, "//船期,
                      +"rg.attribute14 as attribute14, "//航程,
                      +"rg.attribute17 as attribute17, "//是否高速中转,
                      +"rg.attribute18 as attribute18, "//版本,
                      +"rg.attribute19 as attribute19, "//箱型车型,
                      +"rg.attribute20 as attribute20, "//导入类型,
                      +"rg.attribute_number1 as attribute_number1, "//单价,
                      +"rg.attribute_number2 as attribute_number2, "//票价,
                      +"rg1.attribute_number1 as attribute_number100, "//长约操作费,
                      +"rg.attribute_number3 as attribute_number3, "//招标数量,
                      +"rg.attribute_number4 as attribute_number4, "//参考总价,
                      +"rg.update_date as update_date, "//update_date
                      +"rg.update_user as update_user, "//update_user
                      +"ro.servprov_gid as servprov_gid, "
                      +"ro.currency_gid as currency_gid, "//ro币种
                      +"lane.source_geo_hierarchy_gid as source_geo_hierarchy_gid, "
                      +"lane.source_location_gid as source_location_gid, "
                      +"lane.source_city as source_city, "
                      +"lane.source_province_code as source_province_code, "
                      +"lane.source_country_code3_gid as source_country_code3_gid, "
                      +"lane.source_postal_code as source_postal_code, "
                      +"lane.dest_geo_hierarchy_gid as dest_geo_hierarchy_gid, "
                      +"lane.dest_location_gid as dest_location_gid, "
                      +"lane.dest_city as dest_city, "
                      +"lane.dest_province_code as dest_province_code, "
                      +"lane.dest_country_code3_gid as dest_country_code3_gid, "
                      +"lane.dest_postal_code as dest_postal_code, "
                      +"rg.insert_user as insert_user, "
                      +"rg.insert_date as insert_date "
                      +"from rate_geo@otmoldprod rg "
                      +"left join rate_offering@otmoldprod ro "
                      +"on rg.rate_offering_gid = ro.rate_offering_gid "
                      +"left join x_lane@otmoldprod lane "
                      +"on rg.x_lane_gid = lane.x_lane_gid "
                      +"left join rate_geo@otmoldprod rg1 "
                      +"on rg.attribute11 = rg1.attribute11 "
                      +"and rg1.attribute20 = '海外海运操作费' "
                      +"where rg.attribute20 in ('海外海运招标','海外海运约价','海外海运询价','海外直达') "
                      +"order by rg.insert_date desc) a "
                      +"where rownum <= "+ (countt+1)*100000 +")"
                      +"where rn > "+ countt*100000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    var insertDataList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var insertDataMap = common.hashMap();
      insertDataMap.put("rate_geo_gid", selectDatas[i].rate_geo_gid);
      insertDataMap.put("rate_geo_gid1", selectDatas[i].rate_geo_gid1);
      insertDataMap.put("rate_geo_xid", selectDatas[i].rate_geo_xid);
      insertDataMap.put("effective_date", selectDatas[i].effective_date);
      insertDataMap.put("expiration_date", selectDatas[i].expiration_date);
      insertDataMap.put("is_active", selectDatas[i].is_active);
      insertDataMap.put("rate_geo_seq", selectDatas[i].rate_geo_seq);
      insertDataMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);
      insertDataMap.put("attribute10", selectDatas[i].attribute10);	//备注,
      insertDataMap.put("attribute11", selectDatas[i].attribute11);	//唯一标识,
      insertDataMap.put("attribute12", selectDatas[i].attribute12);	//船公司,
      insertDataMap.put("attribute13", selectDatas[i].attribute13);	//船期,
      insertDataMap.put("attribute14", selectDatas[i].attribute14);	//航程,
      insertDataMap.put("attribute17", selectDatas[i].attribute17);	//是否高速中转,
      insertDataMap.put("attribute18", selectDatas[i].attribute18);	//版本,
      insertDataMap.put("attribute19", selectDatas[i].attribute19);	//箱型车型,
      insertDataMap.put("attribute20", selectDatas[i].attribute20);	//导入类型,
      insertDataMap.put("attribute_number1", selectDatas[i].attribute_number1);	//单价,
      insertDataMap.put("attribute_number2", selectDatas[i].attribute_number2);	//票价,
      insertDataMap.put("attribute_number1", selectDatas[i].attribute_number100);	//长约操作费,
      insertDataMap.put("attribute_number3", selectDatas[i].attribute_number3);	//招标数量,
      insertDataMap.put("attribute_number4", selectDatas[i].attribute_number4);	//参考总价,
      insertDataMap.put("servprov_gid", selectDatas[i].servprov_gid);
      insertDataMap.put("currency_gid", selectDatas[i].currency_gid);	//ro币种
      insertDataMap.put("source_geo_hierarchy_gid", selectDatas[i].source_geo_hierarchy_gid);
      insertDataMap.put("source_location_gid", selectDatas[i].source_location_gid);
      insertDataMap.put("source_city", selectDatas[i].source_city);
      insertDataMap.put("source_province_code", selectDatas[i].source_province_code);
      insertDataMap.put("source_country_code3_gid", selectDatas[i].source_country_code3_gid);
      insertDataMap.put("source_postal_code", selectDatas[i].source_postal_code);
      insertDataMap.put("dest_geo_hierarchy_gid", selectDatas[i].dest_geo_hierarchy_gid);
      insertDataMap.put("dest_location_gid", selectDatas[i].dest_location_gid);
      insertDataMap.put("dest_city", selectDatas[i].dest_city);
      insertDataMap.put("dest_province_code", selectDatas[i].dest_province_code);
      insertDataMap.put("dest_country_code3_gid", selectDatas[i].dest_country_code3_gid);
      insertDataMap.put("dest_postal_code", selectDatas[i].dest_postal_code);
      insertDataMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      insertDataMap.put("update_date4",selectDatas[i].update_date);//更新日期
      insertDataMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      insertDataMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      // insertDataList.add(insertDataMap);
      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        $.queryService.batchInsert("cmbu_oversea_rate_middle", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        $.queryService.batchInsert("cmbu_oversea_rate_middle", insertDataList);
      }
    }
    // $.queryService.batchInsert("cmbu_oversea_rate_middle", insertDataList);
    countt++;
    if (selectDatas.length < 100000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuOverseaRate4Datas2MiddleTable===============end============")
}

//获取组件费率明细中间表数据
tasks.getCmbuRateLine4Datas2MiddleTable = function($, taskContext, args){
  logmsg("===============getCmbuRate4Datas2MiddleTable==============start===========")

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from "
    +"(select rgcg.rate_geo_gid as rate_geo_gid, "
    +"rg.attribute20 as attribute20, "
    +"rgc.oper1_gid as oper1_gid, "
    +"rgc.left_operand1 as left_operand1, "
    +"rgc.low_value1 as low_value1, "
    +"rgc.and_or1 as and_or1, "
    +"rgc.oper2_gid as oper2_gid, "
    +"rgc.left_operand2 as left_operand2, "
    +"rgc.low_value2 as low_value2, "
    +"rgc.and_or2 as and_or2, "
    +"rgc.oper3_gid as oper3_gid, "
    +"rgc.left_operand3 as left_operand3, "
    +"rgc.low_value3 as low_value3, "
    +"rgc.charge_amount as charge_amount, "//价格
    +"rgc.charge_currency_gid as charge_currency_gid, "//币种
    +"rgc.charge_amount_base  as charge_amount_base, "//基础价格
    +"rgc.charge_unit_uom_code as charge_unit_uom_code, "//计价单位
    +"rgc.charge_unit_count   as charge_unit_count, "//单位价格数量
    +"rgc.charge_multiplier   as charge_multiplier, "//计价方式
    +"rgc.cost_code_gid as cost_code_gid, "//费用名称
    +"rgc.insert_date as insert_date, "//insert_date
    +"rgc.update_date as update_date, "//update_date
    +"rgc.insert_user as insert_user, "//insert_user
    +"rgc.update_user as update_user, "//update_user
    // +"rgc.insert_user as insert_user, "
    // +"rgc.update_user as update_user, "
    // +"rgc.insert_date as insert_date, "
    // +"rgc.update_date as update_date, "
    +"rgc.domain_name as domain_name "
    +"from rate_geo_cost@otmoldprod rgc "
    +"left join rate_geo_cost_group@otmoldprod rgcg "
    +"on rgc.rate_geo_cost_group_gid = rgcg.rate_geo_cost_group_gid "
    +"left join rate_geo@otmoldprod rg "
    +"on rg.rate_geo_gid = rgcg.rate_geo_gid "
    +"where (rgc.low_value1 <> 'DEFAULT' or rgc.low_value1 is null)"
    +"order by rgc.insert_date desc) a "
    +"where rownum <= "+ (countt+1)*200000 +")"
    +"where rn > "+ countt*200000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    var insertDataList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var insertDataMap = common.hashMap();
      insertDataMap.put("rate_geo_gid", selectDatas[i].rate_geo_gid);
      insertDataMap.put("attribute20", selectDatas[i].attribute20);
      insertDataMap.put("oper1_gid", selectDatas[i].oper1_gid);
      insertDataMap.put("left_operand1", selectDatas[i].left_operand1);
      insertDataMap.put("low_value1", selectDatas[i].low_value1);
      insertDataMap.put("and_or1", selectDatas[i].and_or1);
      insertDataMap.put("oper2_gid", selectDatas[i].oper2_gid);
      insertDataMap.put("left_operand2", selectDatas[i].left_operand2);
      insertDataMap.put("low_value2", selectDatas[i].low_value2);
      insertDataMap.put("and_or2", selectDatas[i].and_or2);
      insertDataMap.put("oper3_gid", selectDatas[i].oper3_gid);
      insertDataMap.put("left_operand3", selectDatas[i].left_operand3);
      insertDataMap.put("low_value3", selectDatas[i].low_value3);
      insertDataMap.put("charge_amount", selectDatas[i].charge_amount);//价格
      insertDataMap.put("charge_currency_gid", selectDatas[i].charge_currency_gid);//币种
      insertDataMap.put("charge_amount_base", selectDatas[i].charge_amount_base);//基础价格
      insertDataMap.put("charge_unit_uom_code", selectDatas[i].charge_unit_uom_code);//计价单位
      insertDataMap.put("charge_unit_count", selectDatas[i].charge_unit_count);//单位价格数量
      insertDataMap.put("charge_multiplier", selectDatas[i].charge_multiplier);//计价方式
      insertDataMap.put("cost_code_gid", selectDatas[i].cost_code_gid);//费用名称
      insertDataMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      insertDataMap.put("update_date4",selectDatas[i].update_date);//更新日期
      insertDataMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      insertDataMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      // insertDataList.add(insertDataMap);
      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        $.queryService.batchInsert("cmbu_rate_line_middle", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        $.queryService.batchInsert("cmbu_rate_line_middle", insertDataList);
      }
    }
    // $.queryService.batchInsert("cmbu_rate_line_middle", insertDataList);

    countt++;
    if (selectDatas.length < 200000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuRate4Datas2MiddleTable===============end============")
}

//获取组件操作费率头表数据进中间表
tasks.getCmbuOverseaOperationRate4Datas2MiddleTable = function($, taskContext, args){
  logmsg("===============getCmbuOverseaOperationRate4Datas2MiddleTable==============start===========")

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from "
                      +"(select rg.rate_geo_gid as rate_geo_gid, "
                      +"rg.rate_geo_xid as rate_geo_xid, "
                      +"rg.effective_date as effective_date, "
                      +"rg.expiration_date as expiration_date, "
                      +"rg.is_active as is_active, "
                      +"rg.rate_geo_seq as rate_geo_seq, "
                      +"rg.rate_geo_desc as rate_geo_desc, "
                      +"rg.attribute10 as attribute10, "//备注,
                      +"rg.attribute11 as attribute11, "//唯一标识,
                      +"rg.attribute12 as attribute12, "//船公司,
                      +"rg.attribute13 as attribute13, "//船期,
                      +"rg.attribute14 as attribute14, "//航程,
                      +"rg.attribute17 as attribute17, "//是否高速中转,
                      +"rg.attribute18 as attribute18, "//版本,
                      +"rg.attribute19 as attribute19, "//箱型车型,
                      +"rg.attribute20 as attribute20, "//导入类型,
                      +"rg.attribute_number1 as attribute_number1, "//单价,
                      +"rg.attribute_number2 as attribute_number2, "//票价,
                      // +"rg1.attribute_number1 as attribute_number100, "//长约操作费,
                      +"rg.attribute_number3 as attribute_number3, "//招标数量,
                      +"rg.attribute_number4 as attribute_number4, "//参考总价,
                      +"rg.update_date as update_date, "//update_date
                      +"rg.update_user as update_user, "//update_user
                      +"ro.servprov_gid as servprov_gid, "
                      +"ro.currency_gid as currency_gid, "//ro币种
                      +"lane.source_geo_hierarchy_gid as source_geo_hierarchy_gid, "
                      +"lane.source_location_gid as source_location_gid, "
                      +"lane.source_city as source_city, "
                      +"lane.source_province_code as source_province_code, "
                      +"lane.source_country_code3_gid as source_country_code3_gid, "
                      +"lane.source_postal_code as source_postal_code, "
                      +"lane.dest_geo_hierarchy_gid as dest_geo_hierarchy_gid, "
                      +"lane.dest_location_gid as dest_location_gid, "
                      +"lane.dest_city as dest_city, "
                      +"lane.dest_province_code as dest_province_code, "
                      +"lane.dest_country_code3_gid as dest_country_code3_gid, "
                      +"lane.dest_postal_code as dest_postal_code, "
                      +"rg.insert_user as insert_user, "
                      +"rg.insert_date as insert_date "
                      +"from rate_geo@otmoldprod rg "
                      +"left join rate_offering@otmoldprod ro "
                      +"on rg.rate_offering_gid = ro.rate_offering_gid "
                      +"left join x_lane@otmoldprod lane "
                      +"on rg.x_lane_gid = lane.x_lane_gid "
                      // +"left join rate_geo@otmoldprod rg1 "
                      // +"on rg.attribute11 = rg1.attribute11 "
                      +"where rg.attribute20 = '海外海运操作费' "
                      +"and NOT EXISTS (SELECT '1' FROM rate_geo@otmoldprod rg1 WHERE rg.attribute11 = rg1.attribute11 and rg1.rate_geo_gid <> rg.rate_geo_gid) "
                      +"order by rg.insert_date desc) a "
                      +"where rownum <= "+ (countt+1)*100000 +")"
                      +"where rn > "+ countt*100000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    var insertDataList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var insertDataMap = common.hashMap();
      insertDataMap.put("rate_geo_gid", selectDatas[i].rate_geo_gid);
      insertDataMap.put("rate_geo_xid", selectDatas[i].rate_geo_xid);
      insertDataMap.put("effective_date", selectDatas[i].effective_date);
      insertDataMap.put("expiration_date", selectDatas[i].expiration_date);
      insertDataMap.put("is_active", selectDatas[i].is_active);
      insertDataMap.put("rate_geo_seq", selectDatas[i].rate_geo_seq);
      insertDataMap.put("rate_geo_desc", selectDatas[i].rate_geo_desc);
      insertDataMap.put("attribute10", selectDatas[i].attribute10);	//备注,
      insertDataMap.put("attribute11", selectDatas[i].attribute11);	//唯一标识,
      insertDataMap.put("attribute12", selectDatas[i].attribute12);	//船公司,
      insertDataMap.put("attribute13", selectDatas[i].attribute13);	//船期,
      insertDataMap.put("attribute14", selectDatas[i].attribute14);	//航程,
      insertDataMap.put("attribute17", selectDatas[i].attribute17);	//是否高速中转,
      insertDataMap.put("attribute18", selectDatas[i].attribute18);	//版本,
      insertDataMap.put("attribute19", selectDatas[i].attribute19);	//箱型车型,
      insertDataMap.put("attribute20", selectDatas[i].attribute20);	//导入类型,
      insertDataMap.put("attribute_number1", selectDatas[i].attribute_number1);	//单价,
      insertDataMap.put("attribute_number2", selectDatas[i].attribute_number2);	//票价,
      insertDataMap.put("attribute_number1", selectDatas[i].attribute_number100);	//长约操作费,
      insertDataMap.put("attribute_number3", selectDatas[i].attribute_number3);	//招标数量,
      insertDataMap.put("attribute_number4", selectDatas[i].attribute_number4);	//参考总价,
      insertDataMap.put("servprov_gid", selectDatas[i].servprov_gid);
      insertDataMap.put("currency_gid", selectDatas[i].currency_gid);	//ro币种
      insertDataMap.put("source_geo_hierarchy_gid", selectDatas[i].source_geo_hierarchy_gid);
      insertDataMap.put("source_location_gid", selectDatas[i].source_location_gid);
      insertDataMap.put("source_city", selectDatas[i].source_city);
      insertDataMap.put("source_province_code", selectDatas[i].source_province_code);
      insertDataMap.put("source_country_code3_gid", selectDatas[i].source_country_code3_gid);
      insertDataMap.put("source_postal_code", selectDatas[i].source_postal_code);
      insertDataMap.put("dest_geo_hierarchy_gid", selectDatas[i].dest_geo_hierarchy_gid);
      insertDataMap.put("dest_location_gid", selectDatas[i].dest_location_gid);
      insertDataMap.put("dest_city", selectDatas[i].dest_city);
      insertDataMap.put("dest_province_code", selectDatas[i].dest_province_code);
      insertDataMap.put("dest_country_code3_gid", selectDatas[i].dest_country_code3_gid);
      insertDataMap.put("dest_postal_code", selectDatas[i].dest_postal_code);
      insertDataMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
      insertDataMap.put("update_date4",selectDatas[i].update_date);//更新日期
      insertDataMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      insertDataMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      // insertDataList.add(insertDataMap);
      if (insertDataList.length <= 1999) {
        insertDataList.add(insertDataMap);
      }else {
        $.queryService.batchInsert("cmbu_oversea_rate_middle", insertDataList);
        insertDataList.clear();
        insertDataList.add(insertDataMap);
      }

      if (i == selectDatas.length - 1) {
        $.queryService.batchInsert("cmbu_oversea_rate_middle", insertDataList);
      }
    }
    // $.queryService.batchInsert("cmbu_oversea_rate_middle", insertDataList);
    countt++;
    if (selectDatas.length < 100000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuOverseaOperationRate4Datas2MiddleTable===============end============")
}
