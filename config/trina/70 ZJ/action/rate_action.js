function logmsg(msg){
  common.getLogger("********rate_event.js********").info(msg)
}

// 支架国内陆运费率导入
actions.inland_transport_rateQuery_import = function ($,ns,request, response) {
  logmsg("==========inland_transport_rateQuery_import========start=======")
  var rows = request.getBody().selectedRows;//Excel里所有的行
  logmsg("=======rows========" + rows);
  var message='';
  var check_map=common.hashMap();
  for (var i = 0; i < rows.length; i++) {
      var header = rows[i].header;
      logmsg("===========header===========" + header);
      header.servprov_xid = _isNullOrEmpty(header.servprov_xid) ? '' : header.servprov_xid.toUpperCase();
      header.source_location_xid = _isNullOrEmpty(header.source_location_xid) ? '' : header.source_location_xid.toUpperCase();
      header.source_location_city = _isNullOrEmpty(header.source_location_city) ? '' : header.source_location_city.toUpperCase();
      header.dest_location_xid = _isNullOrEmpty(header.dest_location_xid) ? '' : header.dest_location_xid.toUpperCase();
      header.dest_location_city = _isNullOrEmpty(header.dest_location_city) ? '' : header.dest_location_city.toUpperCase();

      var servprov_xid = header.servprov_xid;
      var effective_date = header.effective_date;
      var expiration_date = header.expiration_date;
      var source_location_xid = header.source_location_xid;
      var source_location_city = header.source_location_city;
      var dest_location_xid = header.dest_location_xid;
      var dest_location_city = header.dest_location_city;
      var rate_geo_desc = header.rate_geo_desc;

      // 1、校验
      // 1.1、承运商
      if (_isNullOrEmpty(servprov_xid)) {
        throw '承运商不能为空'
      }else {
        if (!check_map.get('location')) {
          var servprovList = $.queryService.select("location").eq("location_xid",servprov_xid).eq("is_active","Y").eq("attribute5","承运商").findAll("location_gid");
          if (servprovList.length > 0) {
            header.servprov_gid = servprovList[0].location_gid
            var map = common.hashMap();
            map.put(servprov_xid,servprovList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '承运商['+ servprov_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(servprov_xid)) {
            var servprovList = $.queryService.select("location").eq("location_xid",servprov_xid).eq("is_active","Y").eq("attribute5","承运商").findAll("location_gid");
            if (servprovList.length > 0) {
              header.servprov_gid = servprovList[0].location_gid
              check_map.get('location').put(servprov_xid,servprovList[0].location_gid);
            }else {
              throw '承运商['+ servprov_xid +']在系统中不存在'
            }
          }else {
            header.servprov_gid = check_map.get('location').get(servprov_xid);
          }
        }
      }
      // 1.2、生失效时间校验
      if (new Date(effective_date).getTime() >= new Date(expiration_date).getTime()) {
        throw '生效日期不能晚于或等于失效日期'
      }
      // 1.3、地点校验
      if (_isNullOrEmpty(source_location_xid) && _isNullOrEmpty(source_location_city)) {
        throw '始发地和始发地城市不能同时为空'
      }else if (_isNullOrEmpty(dest_location_xid) && _isNullOrEmpty(dest_location_city)) {
        throw '目的地和目的地城市不能同时为空'
      }else if (!_isNullOrEmpty(source_location_xid) && _isNullOrEmpty(dest_location_xid)) {
        throw '始发地不为空时，目的地不能为空'
      }else if (_isNullOrEmpty(source_location_xid) && !_isNullOrEmpty(dest_location_xid)) {
        throw '目的地不为空时，始发地不能为空'
      }else if (!_isNullOrEmpty(source_location_city) && _isNullOrEmpty(dest_location_city)) {
        throw '始发地城市不为空时，目的地城市不能为空'
      }else if (_isNullOrEmpty(source_location_city) && !_isNullOrEmpty(dest_location_city)) {
        throw '目的地城市不为空时，始发地城市不能为空'
      }
      if (!_isNullOrEmpty(source_location_xid)) {
        // 始发地不为空时，经过上文校验，目的地必然不为空
        if (!check_map.get('location')) {
          var sourceLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",source_location_xid).eq("is_active","Y").findAll("location_gid");
          if (sourceLocationList.length > 0) {
            header.source_location_gid = sourceLocationList[0].location_gid
            var map = common.hashMap();
            map.put(source_location_xid,sourceLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '始发地['+ source_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(source_location_xid)) {
            var sourceLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",source_location_xid).eq("is_active","Y").findAll("location_gid");
            if (sourceLocationList.length > 0) {
              header.source_location_gid = sourceLocationList[0].location_gid
              check_map.get('location').put(source_location_xid,sourceLocationList[0].location_gid);
            }else {
              throw '始发地['+ source_location_xid +']在系统中不存在'
            }
          }else {
            header.source_location_gid = check_map.get('location').get(source_location_xid);
          }
        }
        if (!check_map.get('location')) {
          var destLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",dest_location_xid).eq("is_active","Y").findAll("location_gid");
          if (destLocationList.length > 0) {
            header.dest_location_gid = destLocationList[0].location_gid
            var map = common.hashMap();
            map.put(dest_location_xid,destLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '目的地['+ dest_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(dest_location_xid)) {
            var destLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",dest_location_xid).eq("is_active","Y").findAll("location_gid");
            if (destLocationList.length > 0) {
              header.dest_location_gid = destLocationList[0].location_gid
              check_map.get('location').put(dest_location_xid,destLocationList[0].location_gid);
            }else {
              throw '目的地['+ dest_location_xid +']在系统中不存在'
            }
          }else {
            header.dest_location_gid = check_map.get('location').get(dest_location_xid);
          }
        }
      }else {
        // 始发地为空，经过上文校验，始发地城市和目的地城市必然不为空，
      }
      // 获取单车运费税率
      var tax_rate_list = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1","单车运费").isNotNull("sou3").findAll();
      var tax_rate = '0'
      if (tax_rate_list.length > 0) {
        tax_rate = tax_rate_list[0].sou3;
      }
      // 2、检查同一时间、同一承运商是否有重复数据
      var check_same_data_service = $.queryService.select("inland_transport_rate").eq("servprov_xid",servprov_xid).eq("effective_date",effective_date).eq("expiration_date",expiration_date);

      // 标号
      if (_isNullOrEmpty(rate_geo_desc)) {
        check_same_data_service.isNull("rate_geo_desc");
      }else {
        check_same_data_service.eq("rate_geo_desc",rate_geo_desc);
      }
      // 始发地标识
      if (_isNullOrEmpty(source_location_xid)) {
        check_same_data_service.isNull("source_location_xid");
      }else {
        check_same_data_service.eq("source_location_xid",source_location_xid);
      }
      // 始发地城市
      if (_isNullOrEmpty(source_location_city)) {
        check_same_data_service.isNull("source_location_city");
      }else {
        check_same_data_service.eq("source_location_city",source_location_city);
      }
      // 目的地标识
      if (_isNullOrEmpty(dest_location_xid)) {
        check_same_data_service.isNull("dest_location_xid");
      }else {
        check_same_data_service.eq("dest_location_xid",dest_location_xid);
      }
      // 目的地城市
      if (_isNullOrEmpty(dest_location_city)) {
        check_same_data_service.isNull("dest_location_city");
      }else {
        check_same_data_service.eq("dest_location_city",dest_location_city);
      }
      var check_same_data = check_same_data_service.findAll();
      if (check_same_data.length > 0) {
        // 2.1、更新原数据
        var insert_line_list = common.arrayList();
        var update_line_list = common.arrayList();
        for (var k = 0; k < check_same_data.length; k++) {
          // a、查询明细数据
          var rate_geo_gid = check_same_data[k].rate_geo_gid;
          var same_line_data_list = $.queryService.select("inland_transport_rate_line").eq("rate_geo_gid",rate_geo_gid).findAll();
          var same_line_data_map = common.hashMap();
          for (var l = 0; l < same_line_data_list.length; l++) {
            same_line_data_map.put(same_line_data_list[l].equipment_group_gid,same_line_data_list[l]);
          }
          // b、构造明细更新及插表数据、更新头表数据
          var update_service = $.queryService.createUpdate("inland_transport_rate").eq("rate_geo_gid",rate_geo_gid);
          var update_count = 0;
          if (!_isNullOrEmpty(header.get('4m2_flat')) && header.get('4m2_flat') != 0 && header.get('4m2_flat') != '0'){
            update_count++;
            update_service.set("4m2_flat",header.get('4m2_flat'))
            if (!same_line_data_map.get("TRINA.4M2平板")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.4M2平板");
              line_map.put("equipment_group_xid","4M2平板");
              line_map.put("price",header.get('4m2_flat'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.4M2平板").price = header.get('4m2_flat');
              update_line_list.add(same_line_data_map.get("TRINA.4M2平板"));
            }
          }
          if(!_isNullOrEmpty(header.get('6m8_flat')) && header.get('6m8_flat') != 0 && header.get('6m8_flat') != '0'){
            update_count++;
            update_service.set("6m8_flat",header.get('6m8_flat'))
            if (!same_line_data_map.get("TRINA.6M8平板")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.6M8平板");
              line_map.put("equipment_group_xid","6M8平板");
              line_map.put("price",header.get('6m8_flat'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.6M8平板").price = header.get('6m8_flat');
              update_line_list.add(same_line_data_map.get("TRINA.6M8平板"));
            }
          }
          if(!_isNullOrEmpty(header.get('9m6_flat')) && header.get('9m6_flat') != 0 && header.get('9m6_flat') != '0'){
            update_count++;
            update_service.set("9m6_flat",header.get('9m6_flat'))
            if (!same_line_data_map.get("TRINA.9M6平板")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.9M6平板");
              line_map.put("equipment_group_xid","9M6平板");
              line_map.put("price",header.get('9m6_flat'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.9M6平板").price = header.get('9m6_flat');
              update_line_list.add(same_line_data_map.get("TRINA.9M6平板"));
            }
          }
          if(!_isNullOrEmpty(header.get('13m_flat')) && header.get('13m_flat') != 0 && header.get('13m_flat') != '0'){
            update_count++;
            update_service.set("13m_flat",header.get('13m_flat'))
            if (!same_line_data_map.get("TRINA.13M平板")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.13M平板");
              line_map.put("equipment_group_xid","13M平板");
              line_map.put("price",header.get('13m_flat'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.13M平板").price = header.get('13m_flat');
              update_line_list.add(same_line_data_map.get("TRINA.13M平板"));
            }
          }
          if(!_isNullOrEmpty(header.get('13m75_flat')) && header.get('13m75_flat') != 0 && header.get('13m75_flat') != '0'){
            update_count++;
            update_service.set("13m75_flat",header.get('13m75_flat'))
            if (!same_line_data_map.get("TRINA.13M75平板")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.13M75平板");
              line_map.put("equipment_group_xid","13M75平板");
              line_map.put("price",header.get('13m75_flat'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.13M75平板").price = header.get('13m75_flat');
              update_line_list.add(same_line_data_map.get("TRINA.13M75平板"));
            }
          }
          if(!_isNullOrEmpty(header.get('17m5_flat')) && header.get('17m5_flat') != 0 && header.get('17m5_flat') != '0'){
            update_count++;
            update_service.set("17m5_flat",header.get('17m5_flat'))
            if (!same_line_data_map.get("TRINA.17M5平板")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.17M5平板");
              line_map.put("equipment_group_xid","17M5平板");
              line_map.put("price",header.get('17m5_flat'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.17M5平板").price = header.get('17m5_flat');
              update_line_list.add(same_line_data_map.get("TRINA.17M5平板"));
            }
          }
          if(!_isNullOrEmpty(header.get('4m2_box')) && header.get('4m2_box') != 0 && header.get('4m2_box') != '0'){
            update_count++;
            update_service.set("4m2_box",header.get('4m2_box'))
            if (!same_line_data_map.get("TRINA.4M2厢车")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.4M2厢车");
              line_map.put("equipment_group_xid","4M2厢车");
              line_map.put("price",header.get('4m2_box'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.4M2厢车").price = header.get('4m2_box');
              update_line_list.add(same_line_data_map.get("TRINA.4M2厢车"));
            }
          }
          if(!_isNullOrEmpty(header.get('6m8_box')) && header.get('6m8_box') != 0 && header.get('6m8_box') != '0'){
            update_count++;
            update_service.set("6m8_box",header.get('6m8_box'))
            if (!same_line_data_map.get("TRINA.6M8厢车")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.6M8厢车");
              line_map.put("equipment_group_xid","6M8厢车");
              line_map.put("price",header.get('6m8_box'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.6M8厢车").price = header.get('6m8_box');
              update_line_list.add(same_line_data_map.get("TRINA.6M8厢车"));
            }
          }
          if(!_isNullOrEmpty(header.get('9m6_box')) && header.get('9m6_box') != 0 && header.get('9m6_box') != '0'){
            update_count++;
            update_service.set("9m6_box",header.get('9m6_box'))
            if (!same_line_data_map.get("TRINA.9M6厢车")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.9M6厢车");
              line_map.put("equipment_group_xid","9M6厢车");
              line_map.put("price",header.get('9m6_box'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.9M6厢车").price = header.get('9m6_box');
              update_line_list.add(same_line_data_map.get("TRINA.9M6厢车"));
            }
          }
          if(!_isNullOrEmpty(header.get('13m_box')) && header.get('13m_box') != 0 && header.get('13m_box') != '0'){
            update_count++;
            update_service.set("13m_box",header.get('13m_box'))
            if (!same_line_data_map.get("TRINA.13M厢车")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.13M厢车");
              line_map.put("equipment_group_xid","13M厢车");
              line_map.put("price",header.get('13m_box'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.13M厢车").price = header.get('13m_box');
              update_line_list.add(same_line_data_map.get("TRINA.13M厢车"));
            }
          }
          if(!_isNullOrEmpty(header.get('16m5_box')) && header.get('16m5_box') != 0 && header.get('16m5_box') != '0'){
            update_count++;
            update_service.set("16m5_box",header.get('16m5_box'))
            if (!same_line_data_map.get("TRINA.16M5厢车")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.16M5厢车");
              line_map.put("equipment_group_xid","16M5厢车");
              line_map.put("price",header.get('16m5_box'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.16M5厢车").price = header.get('16m5_box');
              update_line_list.add(same_line_data_map.get("TRINA.16M5厢车"));
            }
          }
          if(!_isNullOrEmpty(header.get('17m5_box')) && header.get('17m5_box') != 0 && header.get('17m5_box') != '0'){
            update_count++;
            update_service.set("17m5_box",header.get('17m5_box'))
            if (!same_line_data_map.get("TRINA.17M5厢车")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.17M5厢车");
              line_map.put("equipment_group_xid","17M5厢车");
              line_map.put("price",header.get('17m5_box'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.17M5厢车").price = header.get('17m5_box');
              update_line_list.add(same_line_data_map.get("TRINA.17M5厢车"));
            }
          }
          if(!_isNullOrEmpty(header.get('6m8_wing')) && header.get('6m8_wing') != 0 && header.get('6m8_wing') != '0'){
            update_count++;
            update_service.set("6m8_wing",header.get('6m8_wing'))
            if (!same_line_data_map.get("TRINA.6M8飞翼")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.6M8飞翼");
              line_map.put("equipment_group_xid","6M8飞翼");
              line_map.put("price",header.get('6m8_wing'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.6M8飞翼").price = header.get('6m8_wing');
              update_line_list.add(same_line_data_map.get("TRINA.6M8飞翼"));
            }
          }
          if(!_isNullOrEmpty(header.get('9m6_wing')) && header.get('9m6_wing') != 0 && header.get('9m6_wing') != '0'){
            update_count++;
            update_service.set("9m6_wing",header.get('9m6_wing'))
            if (!same_line_data_map.get("TRINA.9M6飞翼")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.9M6飞翼");
              line_map.put("equipment_group_xid","9M6飞翼");
              line_map.put("price",header.get('9m6_wing'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.9M6飞翼").price = header.get('9m6_wing');
              update_line_list.add(same_line_data_map.get("TRINA.9M6飞翼"));
            }
          }
          if(!_isNullOrEmpty(header.get('13m_wing')) && header.get('13m_wing') != 0 && header.get('13m_wing') != '0'){
            update_count++;
            update_service.set("13m_wing",header.get('13m_wing'))
            if (!same_line_data_map.get("TRINA.13M飞翼")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.13M飞翼");
              line_map.put("equipment_group_xid","13M飞翼");
              line_map.put("price",header.get('13m_wing'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.13M飞翼").price = header.get('13m_wing');
              update_line_list.add(same_line_data_map.get("TRINA.13M飞翼"));
            }
          }
          if(!_isNullOrEmpty(header.get('16m5_wing')) && header.get('16m5_wing') != 0 && header.get('16m5_wing') != '0'){
            update_count++;
            update_service.set("16m5_wing",header.get('16m5_wing'))
            if (!same_line_data_map.get("TRINA.16M5飞翼")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.16M5飞翼");
              line_map.put("equipment_group_xid","16M5飞翼");
              line_map.put("price",header.get('16m5_wing'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.16M5飞翼").price = header.get('16m5_wing');
              update_line_list.add(same_line_data_map.get("TRINA.16M5飞翼"));
            }
          }
          if(!_isNullOrEmpty(header.get('17m5_wing')) && header.get('17m5_wing') != 0 && header.get('17m5_wing') != '0'){
            update_count++;
            update_service.set("17m5_wing",header.get('17m5_wing'))
            if (!same_line_data_map.get("TRINA.17M5飞翼")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.17M5飞翼");
              line_map.put("equipment_group_xid","17M5飞翼");
              line_map.put("price",header.get('17m5_wing'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.17M5飞翼").price = header.get('17m5_wing');
              update_line_list.add(same_line_data_map.get("TRINA.17M5飞翼"));
            }
          }
          if(!_isNullOrEmpty(header.lcl) && header.lcl != 0 && header.lcl != '0'){
            update_count++;
            update_service.set("lcl",header.lcl)
            if (!same_line_data_map.get("TRINA.配载")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("land_rate_id",rate_geo_gid);
              line_map.put("rate_item","单车运费");
              line_map.put("equipment_group_gid","TRINA.配载");
              line_map.put("equipment_group_xid","配载");
              line_map.put("price",header.lcl);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.配载").price = header.lcl;
              update_line_list.add(same_line_data_map.get("TRINA.配载"));
            }
          }
          logmsg("===========insert_line_list=========" + insert_line_list);
          logmsg("===========update_line_list=========" + update_line_list);
          if (update_count <= 0) {
            throw '必须录入至少一个车型的金额'
          }
          if (insert_line_list.length > 0) {
            $.queryService.batchInsert("inland_transport_rate_line",insert_line_list);
          }
          if (update_line_list.length > 0) {
            $.queryService.batchUpdate("inland_transport_rate_line",update_line_list,"price");
          }
          update_service.update();
        }
      }else {
        // 3、构造数据，插表，执行费率event;
        var insert_map = common.hashMap();
        var line = common.hashMap();
        var line_rows = common.arrayList();
        insert_map.put("header",header);
        insert_map.put("line",line);
        line.put("rows",line_rows);
        if (!_isNullOrEmpty(header.get('4m2_flat')) && header.get('4m2_flat') != 0 && header.get('4m2_flat') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.4M2平板");
          line_map.put("equipment_group_xid","4M2平板");
          line_map.put("price",header.get('4m2_flat'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('6m8_flat')) && header.get('6m8_flat') != 0 && header.get('6m8_flat') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.6M8平板");
          line_map.put("equipment_group_xid","6M8平板");
          line_map.put("price",header.get('6m8_flat'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('9m6_flat')) && header.get('9m6_flat') != 0 && header.get('9m6_flat') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.9M6平板");
          line_map.put("equipment_group_xid","9M6平板");
          line_map.put("price",header.get('9m6_flat'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('13m_flat')) && header.get('13m_flat') != 0 && header.get('13m_flat') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.13M平板");
          line_map.put("equipment_group_xid","13M平板");
          line_map.put("price",header.get('13m_flat'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('13m75_flat')) && header.get('13m75_flat') != 0 && header.get('13m75_flat') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.13M75平板");
          line_map.put("equipment_group_xid","13M75平板");
          line_map.put("price",header.get('13m75_flat'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('17m5_flat')) && header.get('17m5_flat') != 0 && header.get('17m5_flat') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.17M5平板");
          line_map.put("equipment_group_xid","17M5平板");
          line_map.put("price",header.get('17m5_flat'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('4m2_box')) && header.get('4m2_box') != 0 && header.get('4m2_box') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.4M2厢车");
          line_map.put("equipment_group_xid","4M2厢车");
          line_map.put("price",header.get('4m2_box'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('6m8_box')) && header.get('6m8_box') != 0 && header.get('6m8_box') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.6M8厢车");
          line_map.put("equipment_group_xid","6M8厢车");
          line_map.put("price",header.get('6m8_box'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('9m6_box')) && header.get('9m6_box') != 0 && header.get('9m6_box') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.9M6厢车");
          line_map.put("equipment_group_xid","9M6厢车");
          line_map.put("price",header.get('9m6_box'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('13m_box')) && header.get('13m_box') != 0 && header.get('13m_box') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.13M厢车");
          line_map.put("equipment_group_xid","13M厢车");
          line_map.put("price",header.get('13m_box'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('16m5_box')) && header.get('16m5_box') != 0 && header.get('16m5_box') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.16M5厢车");
          line_map.put("equipment_group_xid","16M5厢车");
          line_map.put("price",header.get('16m5_box'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('17m5_box')) && header.get('17m5_box') != 0 && header.get('17m5_box') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.17M5厢车");
          line_map.put("equipment_group_xid","17M5厢车");
          line_map.put("price",header.get('17m5_box'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('6m8_wing')) && header.get('6m8_wing') != 0 && header.get('6m8_wing') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.6M8飞翼");
          line_map.put("equipment_group_xid","6M8飞翼");
          line_map.put("price",header.get('6m8_wing'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('9m6_wing')) && header.get('9m6_wing') != 0 && header.get('9m6_wing') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.9M6飞翼");
          line_map.put("equipment_group_xid","9M6飞翼");
          line_map.put("price",header.get('9m6_wing'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('13m_wing')) && header.get('13m_wing') != 0 && header.get('13m_wing') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.13M飞翼");
          line_map.put("equipment_group_xid","13M飞翼");
          line_map.put("price",header.get('13m_wing'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('16m5_wing')) && header.get('16m5_wing') != 0 && header.get('16m5_wing') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.16M5飞翼");
          line_map.put("equipment_group_xid","16M5飞翼");
          line_map.put("price",header.get('16m5_wing'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('17m5_wing')) && header.get('17m5_wing') != 0 && header.get('17m5_wing') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.17M5飞翼");
          line_map.put("equipment_group_xid","17M5飞翼");
          line_map.put("price",header.get('17m5_wing'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.lcl) && header.lcl != 0 && header.lcl != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.配载");
          line_map.put("equipment_group_xid","配载");
          line_map.put("price",header.lcl);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if (line_rows.length <= 0) {
          throw '必须录入至少一个车型的金额'
        }
        $.queryService.insert("inland_transport_rateQuery",insert_map);
      }
  }
  logmsg("==========inland_transport_rateQuery_import========end=======")
  response.code = 'none'
  response.message = '导入完成'
}

// 支架国际拖车费率导入
actions.oversea_inland_rateQuery_import = function ($,ns,request, response) {
  logmsg("==========oversea_inland_rateQuery_import========start=======")
  var rows = request.getBody().selectedRows;//Excel里所有的行
  logmsg("=======rows========" + rows);
  var message='';
  var check_map=common.hashMap();
  for (var i = 0; i < rows.length; i++) {
      var header = rows[i].header;
      logmsg("===========header===========" + header);
      header.servprov_xid = _isNullOrEmpty(header.servprov_xid) ? '' : header.servprov_xid.toUpperCase();
      header.source_location_xid = _isNullOrEmpty(header.source_location_xid) ? '' : header.source_location_xid.toUpperCase();
      header.dest_location_xid = _isNullOrEmpty(header.dest_location_xid) ? '' : header.dest_location_xid.toUpperCase();
      header.transit_location_xid = _isNullOrEmpty(header.transit_location_xid) ? '' : header.transit_location_xid.toUpperCase();
      var servprov_xid = header.servprov_xid;
      var multimodal_transport = header.multimodal_transport;
      var effective_date = header.effective_date;
      var expiration_date = header.expiration_date;
      var source_location_xid = header.source_location_xid;
      var dest_location_xid = header.dest_location_xid;
      var transit_location_xid = header.transit_location_xid; //中转地
      var rate_geo_desc = header.rate_geo_desc;

      // 1、校验
      // 1.1、承运商
      if (!_isNullOrEmpty(servprov_xid)) {
        if (!check_map.get('location')) {
          var servprovList = $.queryService.select("tms_servprov_query").eq("location_xid",servprov_xid).eq("is_active","Y").findAll("location_gid");
          if (servprovList.length > 0) {
            header.servprov_gid = servprovList[0].location_gid
            var map = common.hashMap();
            map.put(servprov_xid,servprovList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '承运商['+ servprov_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(servprov_xid)) {
            var servprovList = $.queryService.select("tms_servprov_query").eq("location_xid",servprov_xid).eq("is_active","Y").findAll("location_gid");
            if (servprovList.length > 0) {
              header.servprov_gid = servprovList[0].location_gid
              check_map.get('location').put(servprov_xid,servprovList[0].location_gid);
            }else {
              throw '承运商['+ servprov_xid +']在系统中不存在'
            }
          }else {
            header.servprov_gid = check_map.get('location').get(servprov_xid);
          }
        }
      }
      // 1.2、生失效时间校验
      if (new Date(effective_date).getTime() >= new Date(expiration_date).getTime()) {
        throw '生效日期不能晚于或等于失效日期'
      }
      // 1.3、地点校验
      if (_isNullOrEmpty(source_location_xid) || _isNullOrEmpty(dest_location_xid)) {
        throw '始发地和目的地不能为空'
      }
      if (!_isNullOrEmpty(source_location_xid)) {
        // 始发地不为空时，经过上文校验，目的地必然不为空
        if (!check_map.get('location')) {
          var sourceLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",source_location_xid).eq("is_active","Y").findAll("location_gid");
          if (sourceLocationList.length > 0) {
            header.source_location_gid = sourceLocationList[0].location_gid
            var map = common.hashMap();
            map.put(source_location_xid,sourceLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '始发地['+ source_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(source_location_xid)) {
            var sourceLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",source_location_xid).eq("is_active","Y").findAll("location_gid");
            if (sourceLocationList.length > 0) {
              header.source_location_gid = sourceLocationList[0].location_gid
              check_map.get('location').put(source_location_xid,sourceLocationList[0].location_gid);
            }else {
              throw '始发地['+ source_location_xid +']在系统中不存在'
            }
          }else {
            header.source_location_gid = check_map.get('location').get(source_location_xid);
          }
        }
        if (!check_map.get('location')) {
          var destLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",dest_location_xid).eq("is_active","Y").findAll("location_gid");
          if (destLocationList.length > 0) {
            header.dest_location_gid = destLocationList[0].location_gid
            var map = common.hashMap();
            map.put(dest_location_xid,destLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '目的地['+ dest_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(dest_location_xid)) {
            var destLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",dest_location_xid).eq("is_active","Y").findAll("location_gid");
            if (destLocationList.length > 0) {
              header.dest_location_gid = destLocationList[0].location_gid
              check_map.get('location').put(dest_location_xid,destLocationList[0].location_gid);
            }else {
              throw '目的地['+ dest_location_xid +']在系统中不存在'
            }
          }else {
            header.dest_location_gid = check_map.get('location').get(dest_location_xid);
          }
        }
      }
      // 1.4、中转地校验
      if (!_isNullOrEmpty(transit_location_xid)) {
        if (!check_map.get('location')) {
          var transitLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",transit_location_xid).eq("is_active","Y").findAll("location_gid");
          if (transitLocationList.length > 0) {
            header.transit_location_gid = transitLocationList[0].location_gid
            var map = common.hashMap();
            map.put(transit_location_xid,transitLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '目的地['+ transit_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(transit_location_xid)) {
            var transitLocationList = $.queryService.select("tms_transportation_query").eq("location_xid",transit_location_xid).eq("is_active","Y").findAll("location_gid");
            if (transitLocationList.length > 0) {
              header.transit_location_gid = transitLocationList[0].location_gid
              check_map.get('location').put(transit_location_xid,transitLocationList[0].location_gid);
            }else {
              throw '目的地['+ transit_location_xid +']在系统中不存在'
            }
          }else {
            header.transit_location_gid = check_map.get('location').get(transit_location_xid);
          }
        }
      }
      // 1.5、多式联运校验
      if (_isNullOrEmpty(multimodal_transport)) {
        throw '多式联运不能为空'
      }else {
        if (!check_map.get("tms_multimodal_transport")) {
          var tms_multimodal_transport_data = $.queryService.select("choice").eq("category","tms_multimodal_transport").findAll();
          var map = common.hashMap();
          for (var kk = 0; kk < tms_multimodal_transport_data.length; kk++) {
            map.put(tms_multimodal_transport_data[kk].label,tms_multimodal_transport_data[kk].value);
          }
          check_map.put("tms_multimodal_transport",map);
        }
        if (_isNullOrEmpty(check_map.get("tms_multimodal_transport").get(multimodal_transport))) {
          throw '多式联运['+ multimodal_transport +']在系统中不存在'
        }else {
          header.multimodal_transport = check_map.get("tms_multimodal_transport").get(multimodal_transport);
        }
      }
      // 获取内陆运费税率
      var tax_rate_list = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1","内陆运费").isNotNull("sou3").findAll();
      var tax_rate = '0'
      if (tax_rate_list.length > 0) {
        tax_rate = tax_rate_list[0].sou3;
      }
      // 2、检查同一时间、同一承运商是否有重复数据
      var check_same_data_service = $.queryService.select("oversea_inland_rate").eq("effective_date",effective_date).eq("expiration_date",expiration_date);

      // 承运商
      if (_isNullOrEmpty(servprov_xid)) {
        check_same_data_service.isNull("servprov_xid");
      }else {
        check_same_data_service.eq("servprov_xid",servprov_xid);
      }
      // 标号
      if (_isNullOrEmpty(rate_geo_desc)) {
        check_same_data_service.isNull("rate_geo_desc");
      }else {
        check_same_data_service.eq("rate_geo_desc",rate_geo_desc);
      }
      // 始发地标识
      if (_isNullOrEmpty(source_location_xid)) {
        check_same_data_service.isNull("source_location_xid");
      }else {
        check_same_data_service.eq("source_location_xid",source_location_xid);
      }
      // 目的地标识
      if (_isNullOrEmpty(dest_location_xid)) {
        check_same_data_service.isNull("dest_location_xid");
      }else {
        check_same_data_service.eq("dest_location_xid",dest_location_xid);
      }
      // 中转地标识
      if (_isNullOrEmpty(transit_location_xid)) {
        check_same_data_service.isNull("transit_location_xid");
      }else {
        check_same_data_service.eq("transit_location_xid",transit_location_xid);
      }
      var check_same_data = check_same_data_service.findAll();
      if (check_same_data.length > 0) {
        // 2.1、更新原数据
        var insert_line_list = common.arrayList();
        var update_line_list = common.arrayList();
        for (var k = 0; k < check_same_data.length; k++) {
          // a、查询明细数据
          var rate_geo_gid = check_same_data[k].rate_geo_gid;
          var same_line_data_list = $.queryService.select("oversea_inland_rate_line").eq("rate_geo_gid",rate_geo_gid).findAll();
          var same_line_data_map = common.hashMap();
          for (var l = 0; l < same_line_data_list.length; l++) {
            same_line_data_map.put(same_line_data_list[l].equipment_group_gid,same_line_data_list[l]);
          }
          // b、构造明细更新及插表数据、更新头表数据
          var update_service = $.queryService.createUpdate("oversea_inland_rate").eq("rate_geo_gid",rate_geo_gid);
          var update_count = 0;
          if (!_isNullOrEmpty(header.get('20gp')) && header.get('20gp') != 0 && header.get('20gp') != '0'){
            update_count++;
            update_service.set("20gp",header.get('20gp'))
            if (!same_line_data_map.get("TRINA.20GP")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.20GP");
              line_map.put("equipment_group_xid","20GP");
              line_map.put("price",header.get('20gp'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.20GP").price = header.get('20gp');
              update_line_list.add(same_line_data_map.get("TRINA.20GP"));
            }
          }
          if(!_isNullOrEmpty(header.get('20hz')) && header.get('20hz') != 0 && header.get('20hz') != '0'){
            update_count++;
            update_service.set("20hz",header.get('20hz'))
            if (!same_line_data_map.get("TRINA.20HZ")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.20HZ");
              line_map.put("equipment_group_xid","20HZ");
              line_map.put("price",header.get('20hz'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.20HZ").price = header.get('20hz');
              update_line_list.add(same_line_data_map.get("TRINA.20HZ"));
            }
          }
          if(!_isNullOrEmpty(header.get('20re')) && header.get('20re') != 0 && header.get('20re') != '0'){
            update_count++;
            update_service.set("20re",header.get('20re'))
            if (!same_line_data_map.get("TRINA.20RE")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.20RE");
              line_map.put("equipment_group_xid","20RE");
              line_map.put("price",header.get('20re'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.20RE").price = header.get('20re');
              update_line_list.add(same_line_data_map.get("TRINA.20RE"));
            }
          }
          if(!_isNullOrEmpty(header.get('20rf')) && header.get('20rf') != 0 && header.get('20rf') != '0'){
            update_count++;
            update_service.set("20rf",header.get('20rf'))
            if (!same_line_data_map.get("TRINA.20RF")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.20RF");
              line_map.put("equipment_group_xid","20RF");
              line_map.put("price",header.get('20rf'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.20RF").price = header.get('20rf');
              update_line_list.add(same_line_data_map.get("TRINA.20RF"));
            }
          }
          if(!_isNullOrEmpty(header.get('40gp')) && header.get('40gp') != 0 && header.get('40gp') != '0'){
            update_count++;
            update_service.set("40gp",header.get('40gp'))
            if (!same_line_data_map.get("TRINA.40GP")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.40GP");
              line_map.put("equipment_group_xid","40GP");
              line_map.put("price",header.get('40gp'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.40GP").price = header.get('40gp');
              update_line_list.add(same_line_data_map.get("TRINA.40GP"));
            }
          }
          if(!_isNullOrEmpty(header.get('40hc')) && header.get('40hc') != 0 && header.get('40hc') != '0'){
            update_count++;
            update_service.set("40hc",header.get('40hc'))
            if (!same_line_data_map.get("TRINA.40HC")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.40HC");
              line_map.put("equipment_group_xid","40HC");
              line_map.put("price",header.get('40hc'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.40HC").price = header.get('40hc');
              update_line_list.add(same_line_data_map.get("TRINA.40HC"));
            }
          }
          if(!_isNullOrEmpty(header.get('40hr')) && header.get('40hr') != 0 && header.get('40hr') != '0'){
            update_count++;
            update_service.set("40hr",header.get('40hr'))
            if (!same_line_data_map.get("TRINA.40HR")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.40HR");
              line_map.put("equipment_group_xid","40HR");
              line_map.put("price",header.get('40hr'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.40HR").price = header.get('40hr');
              update_line_list.add(same_line_data_map.get("TRINA.40HR"));
            }
          }
          if(!_isNullOrEmpty(header.get('40hz')) && header.get('40hz') != 0 && header.get('40hz') != '0'){
            update_count++;
            update_service.set("40hz",header.get('40hz'))
            if (!same_line_data_map.get("TRINA.40HZ")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.40HZ");
              line_map.put("equipment_group_xid","40HZ");
              line_map.put("price",header.get('40hz'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.40HZ").price = header.get('40hz');
              update_line_list.add(same_line_data_map.get("TRINA.40HZ"));
            }
          }
          if(!_isNullOrEmpty(header.get('40pc')) && header.get('40pc') != 0 && header.get('40pc') != '0'){
            update_count++;
            update_service.set("40pc",header.get('40pc'))
            if (!same_line_data_map.get("TRINA.40PC")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.40PC");
              line_map.put("equipment_group_xid","40PC");
              line_map.put("price",header.get('40pc'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.40PC").price = header.get('40pc');
              update_line_list.add(same_line_data_map.get("TRINA.40PC"));
            }
          }
          if(!_isNullOrEmpty(header.get('40re')) && header.get('40re') != 0 && header.get('40re') != '0'){
            update_count++;
            update_service.set("40re",header.get('40re'))
            if (!same_line_data_map.get("TRINA.40RE")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.40RE");
              line_map.put("equipment_group_xid","40RE");
              line_map.put("price",header.get('40re'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.40RE").price = header.get('40re');
              update_line_list.add(same_line_data_map.get("TRINA.40RE"));
            }
          }
          if(!_isNullOrEmpty(header.get('40rf')) && header.get('40rf') != 0 && header.get('40rf') != '0'){
            update_count++;
            update_service.set("40rf",header.get('40rf'))
            if (!same_line_data_map.get("TRINA.40RF")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.40RF");
              line_map.put("equipment_group_xid","40RF");
              line_map.put("price",header.get('40rf'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.40RF").price = header.get('40rf');
              update_line_list.add(same_line_data_map.get("TRINA.40RF"));
            }
          }
          if(!_isNullOrEmpty(header.get('45gp')) && header.get('45gp') != 0 && header.get('45gp') != '0'){
            update_count++;
            update_service.set("45gp",header.get('45gp'))
            if (!same_line_data_map.get("TRINA.45GP")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.45GP");
              line_map.put("equipment_group_xid","45GP");
              line_map.put("price",header.get('45gp'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.45GP").price = header.get('45gp');
              update_line_list.add(same_line_data_map.get("TRINA.45GP"));
            }
          }
          if(!_isNullOrEmpty(header.get('45hc')) && header.get('45hc') != 0 && header.get('45hc') != '0'){
            update_count++;
            update_service.set("45hc",header.get('45hc'))
            if (!same_line_data_map.get("TRINA.45HC")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.45HC");
              line_map.put("equipment_group_xid","45HC");
              line_map.put("price",header.get('45hc'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.45HC").price = header.get('45hc');
              update_line_list.add(same_line_data_map.get("TRINA.45HC"));
            }
          }
          if(!_isNullOrEmpty(header.get('53rf')) && header.get('53rf') != 0 && header.get('53rf') != '0'){
            update_count++;
            update_service.set("53rf",header.get('53rf'))
            if (!same_line_data_map.get("TRINA.53RF")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.53RF");
              line_map.put("equipment_group_xid","53RF");
              line_map.put("price",header.get('53rf'));
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.53RF").price = header.get('53rf');
              update_line_list.add(same_line_data_map.get("TRINA.53RF"));
            }
          }
          if(!_isNullOrEmpty(header.lcl) && header.lcl != 0 && header.lcl != '0'){
            update_count++;
            update_service.set("lcl",header.lcl)
            if (!same_line_data_map.get("TRINA.LCL")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.LCL");
              line_map.put("equipment_group_xid","LCL");
              line_map.put("price",header.lcl);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.LCL").price = header.lcl;
              update_line_list.add(same_line_data_map.get("TRINA.LCL"));
            }
          }
          if(!_isNullOrEmpty(header.air) && header.air != 0 && header.air != '0'){
            update_count++;
            update_service.set("air",header.air)
            if (!same_line_data_map.get("TRINA.AIR")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.AIR");
              line_map.put("equipment_group_xid","AIR");
              line_map.put("price",header.air);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.AIR").price = header.air;
              update_line_list.add(same_line_data_map.get("TRINA.AIR"));
            }
          }
          if(!_isNullOrEmpty(header.large) && header.large != 0 && header.large != '0'){
            update_count++;
            update_service.set("large",header.large)
            if (!same_line_data_map.get("TRINA.框架箱")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("trailer_rate_id",rate_geo_gid);
              line_map.put("rate_item","内陆运费");
              line_map.put("equipment_group_gid","TRINA.框架箱");
              line_map.put("equipment_group_xid","框架箱");
              line_map.put("price",header.large);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("TRINA.框架箱").price = header.large;
              update_line_list.add(same_line_data_map.get("TRINA.框架箱"));
            }
          }
          logmsg("===========insert_line_list=========" + insert_line_list);
          logmsg("===========update_line_list=========" + update_line_list);
          if (update_count <= 0) {
            throw '必须录入至少一个箱型的金额'
          }
          if (insert_line_list.length > 0) {
            $.queryService.batchInsert("oversea_inland_rate_line",insert_line_list);
          }
          if (update_line_list.length > 0) {
            $.queryService.batchUpdate("oversea_inland_rate_line",update_line_list,"price");
          }
          update_service.update();
        }
      }else {
        // 3、构造数据，插表，执行费率event;
        var insert_map = common.hashMap();
        var line = common.hashMap();
        var line_rows = common.arrayList();
        insert_map.put("header",header);
        insert_map.put("line",line);
        line.put("rows",line_rows);

        if (!_isNullOrEmpty(header.get('20gp')) && header.get('20gp') != 0 && header.get('20gp') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.20GP");
          line_map.put("equipment_group_xid","20GP");
          line_map.put("price",header.get('20gp'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('20hz')) && header.get('20hz') != 0 && header.get('20hz') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.20HZ");
          line_map.put("equipment_group_xid","20HZ");
          line_map.put("price",header.get('20hz'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('20re')) && header.get('20re') != 0 && header.get('20re') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.20RE");
          line_map.put("equipment_group_xid","20RE");
          line_map.put("price",header.get('20re'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('20rf')) && header.get('20rf') != 0 && header.get('20rf') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.20RF");
          line_map.put("equipment_group_xid","20RF");
          line_map.put("price",header.get('20rf'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('40gp')) && header.get('40gp') != 0 && header.get('40gp') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.40GP");
          line_map.put("equipment_group_xid","40GP");
          line_map.put("price",header.get('40gp'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('40hc')) && header.get('40hc') != 0 && header.get('40hc') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.40HC");
          line_map.put("equipment_group_xid","40HC");
          line_map.put("price",header.get('40hc'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('40hr')) && header.get('40hr') != 0 && header.get('40hr') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.40HR");
          line_map.put("equipment_group_xid","40HR");
          line_map.put("price",header.get('40hr'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('40hz')) && header.get('40hz') != 0 && header.get('40hz') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.40HZ");
          line_map.put("equipment_group_xid","40HZ");
          line_map.put("price",header.get('40hz'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('40pc')) && header.get('40pc') != 0 && header.get('40pc') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.40PC");
          line_map.put("equipment_group_xid","40PC");
          line_map.put("price",header.get('40pc'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('40re')) && header.get('40re') != 0 && header.get('40re') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.40RE");
          line_map.put("equipment_group_xid","40RE");
          line_map.put("price",header.get('40re'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('40rf')) && header.get('40rf') != 0 && header.get('40rf') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.40RF");
          line_map.put("equipment_group_xid","40RF");
          line_map.put("price",header.get('40rf'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('45gp')) && header.get('45gp') != 0 && header.get('45gp') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.45GP");
          line_map.put("equipment_group_xid","45GP");
          line_map.put("price",header.get('45gp'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('45hc')) && header.get('45hc') != 0 && header.get('45hc') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.45HC");
          line_map.put("equipment_group_xid","45HC");
          line_map.put("price",header.get('45hc'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.get('53rf')) && header.get('53rf') != 0 && header.get('53rf') != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.53RF");
          line_map.put("equipment_group_xid","53RF");
          line_map.put("price",header.get('53rf'));
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.lcl) && header.lcl != 0 && header.lcl != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.LCL");
          line_map.put("equipment_group_xid","LCL");
          line_map.put("price",header.lcl);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.air) && header.air != 0 && header.air != '0'){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.AIR");
          line_map.put("equipment_group_xid","AIR");
          line_map.put("price",header.air);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.large)){
          var line_map = common.hashMap();
          line_map.put("equipment_group_gid","TRINA.框架箱");
          line_map.put("equipment_group_xid","框架箱");
          line_map.put("price",header.large);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",tax_rate);
          line_rows.add(line_map);
        }
        if (line_rows.length <= 0) {
          throw '必须录入至少一个箱型的金额'
        }
        $.queryService.insert("oversea_inland_rateQuery",insert_map);
      }
  }
  logmsg("==========oversea_inland_rateQuery_import========end=======")
  response.code = 'none'
  response.message = '导入完成'
}

// 支架国际localCharge费率导入
actions.local_charge_rateQuery_import = function ($,ns,request, response) {
  logmsg("==========local_charge_rateQuery_import========start=======")
  var rows = request.getBody().selectedRows;//Excel里所有的行
  logmsg("=======rows========" + rows);
  var message='';
  var check_map=common.hashMap();
  for (var i = 0; i < rows.length; i++) {
      var header = rows[i].header;
      logmsg("===========header===========" + header);
      header.source_location_xid = _isNullOrEmpty(header.source_location_xid) ? '' : header.source_location_xid.toUpperCase();
      header.dest_location_xid = _isNullOrEmpty(header.dest_location_xid) ? '' : header.dest_location_xid.toUpperCase();
      header.equipment_group_xid = _isNullOrEmpty(header.equipment_group_xid) ? '' : header.equipment_group_xid.toUpperCase();
      // var servprov_xid = header.servprov_xid;
      var effective_date = header.effective_date;
      var expiration_date = header.expiration_date;
      var source_location_xid = header.source_location_xid;
      var dest_location_xid = header.dest_location_xid;
      var equipment_group_xid = header.equipment_group_xid;
      var rate_geo_desc = header.rate_geo_desc;

      // 1、校验
      // 1.1、承运商
      // 23-11-23 gaoyang 去除承运商字段
      // if (!_isNullOrEmpty(servprov_xid)) {
      //   if (!check_map.get('location')) {
      //     var servprovList = $.queryService.select("location").eq("location_xid",servprov_xid).findAll("location_gid");
      //     if (servprovList.length > 0) {
      //       header.servprov_gid = servprovList[0].location_gid
      //       var map = common.hashMap();
      //       map.put(servprov_xid,servprovList[0].location_gid);
      //       check_map.put('location',map);
      //     }else {
      //       throw '承运商['+ servprov_xid +']在系统中不存在'
      //     }
      //   }else {
      //     if (!check_map.get('location').get(servprov_xid)) {
      //       var servprovList = $.queryService.select("location").eq("location_xid",servprov_xid).findAll("location_gid");
      //       if (servprovList.length > 0) {
      //         header.servprov_gid = servprovList[0].location_gid
      //         check_map.get('location').put(servprov_xid,servprovList[0].location_gid);
      //       }else {
      //         throw '承运商['+ servprov_xid +']在系统中不存在'
      //       }
      //     }else {
      //       header.servprov_gid = check_map.get('location').get(servprov_xid);
      //     }
      //   }
      // }
      // 1.2、生失效时间校验
      if (new Date(effective_date).getTime() >= new Date(expiration_date).getTime()) {
        throw '生效日期不能晚于或等于失效日期'
      }
      // 1.3、箱型校验
      if (_isNullOrEmpty(equipment_group_xid)) {
        throw '箱型不能为空'
      }else {
        if (!check_map.get('equipment_group')) {
          var equipmentGroupList = $.queryService.select("equipment_group").eq("equipment_group_xid",equipment_group_xid).findAll("equipment_group_gid");
          if (equipmentGroupList.length > 0) {
            header.equipment_group_gid = equipmentGroupList[0].equipment_group_gid
            var map = common.hashMap();
            map.put(equipment_group_xid,equipmentGroupList[0].equipment_group_gid);
            check_map.put('equipment_group',map);
          }else {
            throw '箱型['+ equipment_group_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('equipment_group').get(equipment_group_xid)) {
            var equipmentGroupList = $.queryService.select("equipment_group").eq("equipment_group_xid",equipment_group_xid).findAll("equipment_group_gid");
            if (equipmentGroupList.length > 0) {
              header.equipment_group_gid = equipmentGroupList[0].equipment_group_gid
              check_map.get('equipment_group').put(equipment_group_xid,equipmentGroupList[0].equipment_group_gid);
            }else {
              throw '箱型['+ equipment_group_xid +']在系统中不存在'
            }
          }else {
            header.equipment_group_gid = check_map.get('equipment_group').get(equipment_group_xid);
          }
        }
      }
      // 1.4、地点校验
      if (_isNullOrEmpty(source_location_xid)) {
        throw '始发港不能为空'
      }
      if (!_isNullOrEmpty(source_location_xid)) {
        // 始发港不为空时，经过上文校验，目的港必然不为空
        if (!check_map.get('location')) {
          var sourceLocationList = $.queryService.select("location").eq("location_xid",source_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
          if (sourceLocationList.length > 0) {
            header.source_location_gid = sourceLocationList[0].location_gid
            var map = common.hashMap();
            map.put(source_location_xid,sourceLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '始发港['+ source_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(source_location_xid)) {
            var sourceLocationList = $.queryService.select("location").eq("location_xid",source_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
            if (sourceLocationList.length > 0) {
              header.source_location_gid = sourceLocationList[0].location_gid
              check_map.get('location').put(source_location_xid,sourceLocationList[0].location_gid);
            }else {
              throw '始发港['+ source_location_xid +']在系统中不存在'
            }
          }else {
            header.source_location_gid = check_map.get('location').get(source_location_xid);
          }
        }
      }
      if (!_isNullOrEmpty(dest_location_xid)) {
        if (!check_map.get('location')) {
          var destLocationList = $.queryService.select("location").eq("location_xid",dest_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
          if (destLocationList.length > 0) {
            header.dest_location_gid = destLocationList[0].location_gid
            var map = common.hashMap();
            map.put(dest_location_xid,destLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '目的港['+ dest_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(dest_location_xid)) {
            var destLocationList = $.queryService.select("location").eq("location_xid",dest_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
            if (destLocationList.length > 0) {
              header.dest_location_gid = destLocationList[0].location_gid
              check_map.get('location').put(dest_location_xid,destLocationList[0].location_gid);
            }else {
              throw '目的港['+ dest_location_xid +']在系统中不存在'
            }
          }else {
            header.dest_location_gid = check_map.get('location').get(dest_location_xid);
          }
        }
      }
      // 2、检查同一时间、同一承运商是否有重复数据
      var check_same_data_service = $.queryService.select("local_charge_rate").eq("effective_date",effective_date).eq("expiration_date",expiration_date);

      // 标号
      if (_isNullOrEmpty(rate_geo_desc)) {
        check_same_data_service.isNull("rate_geo_desc");
      }else {
        check_same_data_service.eq("rate_geo_desc",rate_geo_desc);
      }
      // 始发地标识
      if (_isNullOrEmpty(source_location_xid)) {
        check_same_data_service.isNull("source_location_xid");
      }else {
        check_same_data_service.eq("source_location_xid",source_location_xid);
      }
      // 目的地标识
      if (_isNullOrEmpty(dest_location_xid)) {
        check_same_data_service.isNull("dest_location_xid");
      }else {
        check_same_data_service.eq("dest_location_xid",dest_location_xid);
      }
      // 箱型
      if (_isNullOrEmpty(equipment_group_xid)) {
        check_same_data_service.isNull("equipment_group_xid");
      }else {
        check_same_data_service.eq("equipment_group_xid",equipment_group_xid);
      }
      var check_same_data = check_same_data_service.findAll();
      if (check_same_data.length > 0) {
        // 2.1、更新原数据
        var insert_line_list = common.arrayList();
        var update_line_list = common.arrayList();
        for (var k = 0; k < check_same_data.length; k++) {
          // a、查询明细数据
          var rate_geo_gid = check_same_data[k].rate_geo_gid;
          var same_line_data_list = $.queryService.select("local_charge_rate_line").eq("rate_geo_gid",rate_geo_gid).findAll();
          var same_line_data_map = common.hashMap();
          for (var l = 0; l < same_line_data_list.length; l++) {
            same_line_data_map.put(same_line_data_list[l].rate_item,same_line_data_list[l]);
          }
          // b、构造明细更新及插表数据、更新头表数据
          var update_service = $.queryService.createUpdate("local_charge_rate").eq("rate_geo_gid",rate_geo_gid);
          var update_count = 0;
          if (!_isNullOrEmpty(header.customs_charges) && header.customs_charges != 0 && header.customs_charges != '0'){
            update_count++;
            update_service.set("customs_charges",header.customs_charges)
            if (!same_line_data_map.get("报关费")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","报关费");
              line_map.put("price",header.customs_charges);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("报关费").price = header.customs_charges;
              update_line_list.add(same_line_data_map.get("报关费"));
            }
          }
          if(!_isNullOrEmpty(header.thc) && header.thc != 0 && header.thc != '0'){
            update_count++;
            update_service.set("thc",header.thc)
            if (!same_line_data_map.get("THC")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","THC");
              line_map.put("price",header.thc);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("THC").price = header.thc;
              update_line_list.add(same_line_data_map.get("THC"));
            }
          }
          if(!_isNullOrEmpty(header.booking_fees) && header.booking_fees != 0 && header.booking_fees != '0'){
            update_count++;
            update_service.set("booking_fees",header.booking_fees)
            if (!same_line_data_map.get("订舱费")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","订舱费");
              line_map.put("price",header.booking_fees);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("订舱费").price = header.booking_fees;
              update_line_list.add(same_line_data_map.get("订舱费"));
            }
          }
          if(!_isNullOrEmpty(header.doc_fees) && header.doc_fees != 0 && header.doc_fees != '0'){
            update_count++;
            update_service.set("doc_fees",header.doc_fees)
            if (!same_line_data_map.get("文件费")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","文件费");
              line_map.put("price",header.doc_fees);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("文件费").price = header.doc_fees;
              update_line_list.add(same_line_data_map.get("文件费"));
            }
          }
          if(!_isNullOrEmpty(header.seal_fees) && header.seal_fees != 0 && header.seal_fees != '0'){
            update_count++;
            update_service.set("seal_fees",header.seal_fees)
            if (!same_line_data_map.get("封志")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","封志");
              line_map.put("price",header.seal_fees);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("封志").price = header.seal_fees;
              update_line_list.add(same_line_data_map.get("封志"));
            }
          }
          if(!_isNullOrEmpty(header.vgm) && header.vgm != 0 && header.vgm != '0'){
            update_count++;
            update_service.set("vgm",header.vgm)
            if (!same_line_data_map.get("VGM")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","VGM");
              line_map.put("price",header.vgm);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("VGM").price = header.vgm;
              update_line_list.add(same_line_data_map.get("VGM"));
            }
          }
          if(!_isNullOrEmpty(header.manifest_fees) && header.manifest_fees != 0 && header.manifest_fees != '0'){
            update_count++;
            update_service.set("manifest_fees",header.manifest_fees)
            if (!same_line_data_map.get("舱单费")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","舱单费");
              line_map.put("price",header.manifest_fees);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("舱单费").price = header.manifest_fees;
              update_line_list.add(same_line_data_map.get("舱单费"));
            }
          }
          if(!_isNullOrEmpty(header.security_fees) && header.security_fees != 0 && header.security_fees != '0'){
            update_count++;
            update_service.set("security_fees",header.security_fees)
            if (!same_line_data_map.get("安保费")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("local_charge_rate_id",rate_geo_gid);
              line_map.put("rate_item","安保费");
              line_map.put("price",header.security_fees);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("安保费").price = header.security_fees;
              update_line_list.add(same_line_data_map.get("安保费"));
            }
          }
          logmsg("===========insert_line_list=========" + insert_line_list);
          logmsg("===========update_line_list=========" + update_line_list);
          if (update_count <= 0) {
            throw '必须录入至少一个费用项的金额'
          }
          if (insert_line_list.length > 0) {
            $.queryService.batchInsert("local_charge_rate_line",insert_line_list);
          }
          if (update_line_list.length > 0) {
            $.queryService.batchUpdate("local_charge_rate_line",update_line_list,"price");
          }
          update_service.update();
        }
      }else {
        // 3、构造数据，插表，执行费率event;
        var insert_map = common.hashMap();
        var line = common.hashMap();
        var line_rows = common.arrayList();
        insert_map.put("header",header);
        insert_map.put("line",line);
        line.put("rows",line_rows);
        if (!_isNullOrEmpty(header.customs_charges) && header.customs_charges != 0 && header.customs_charges != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","报关费");
          line_map.put("price",header.customs_charges);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.thc) && header.thc != 0 && header.thc != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","THC");
          line_map.put("price",header.thc);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.booking_fees) && header.booking_fees != 0 && header.booking_fees != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","订舱费");
          line_map.put("price",header.booking_fees);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.doc_fees) && header.doc_fees != 0 && header.doc_fees != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","文件费");
          line_map.put("price",header.doc_fees);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.seal_fees) && header.seal_fees != 0 && header.seal_fees != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","封志");
          line_map.put("price",header.seal_fees);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.vgm) && header.vgm != 0 && header.vgm != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","VGM");
          line_map.put("price",header.vgm);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.manifest_fees) && header.manifest_fees != 0 && header.manifest_fees != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","舱单费");
          line_map.put("price",header.manifest_fees);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if(!_isNullOrEmpty(header.security_fees) && header.security_fees != 0 && header.security_fees != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","安保费");
          line_map.put("price",header.security_fees);
          line_map.put("currency",'CNY');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if (line_rows.length <= 0) {
          throw '必须录入至少一个费用项的金额'
        }
        $.queryService.insert("local_charge_rateQuery",insert_map);
      }
  }
  logmsg("==========local_charge_rateQuery_import========end=======")
  response.code = 'none'
  response.message = '导入完成'
}

// 支架国际海运费率导入
actions.ocean_rateQuery_import = function ($,ns,request, response) {
  logmsg("==========ocean_rateQuery_import========start=======")
  var rows = request.getBody().selectedRows;//Excel里所有的行
  logmsg("=======rows========" + rows);
  var message='';
  var check_map=common.hashMap();
  for (var i = 0; i < rows.length; i++) {
      var header = rows[i].header;
      logmsg("===========header===========" + header);
      logmsg("===========header===========" + header);
      header.servprov_xid = _isNullOrEmpty(header.servprov_xid) ? '' : header.servprov_xid.toUpperCase();
      header.source_location_xid = _isNullOrEmpty(header.source_location_xid) ? '' : header.source_location_xid.toUpperCase();
      header.dest_location_xid = _isNullOrEmpty(header.dest_location_xid) ? '' : header.dest_location_xid.toUpperCase();
      header.equipment_group_xid = _isNullOrEmpty(header.equipment_group_xid) ? '' : header.equipment_group_xid.toUpperCase();
      var servprov_xid = header.servprov_xid;
      var effective_date = header.effective_date;
      var expiration_date = header.expiration_date;
      var source_location_xid = header.source_location_xid;
      var dest_location_xid = header.dest_location_xid;
      var equipment_group_xid = header.equipment_group_xid;
      var rate_geo_desc = header.rate_geo_desc;

      // 1、校验
      // 1.1、承运商
      if (_isNullOrEmpty(servprov_xid)) {
        throw '承运商不能为空'
      }else {
        if (!check_map.get('location')) {
          var servprovList = $.queryService.select("tms_servprov_query").eq("location_xid",servprov_xid).eq("is_active","Y").findAll("location_gid");
          if (servprovList.length > 0) {
            header.servprov_gid = servprovList[0].location_gid
            var map = common.hashMap();
            map.put(servprov_xid,servprovList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '承运商['+ servprov_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(servprov_xid)) {
            var servprovList = $.queryService.select("tms_servprov_query").eq("location_xid",servprov_xid).eq("is_active","Y").findAll("location_gid");
            if (servprovList.length > 0) {
              header.servprov_gid = servprovList[0].location_gid
              check_map.get('location').put(servprov_xid,servprovList[0].location_gid);
            }else {
              throw '承运商['+ servprov_xid +']在系统中不存在'
            }
          }else {
            header.servprov_gid = check_map.get('location').get(servprov_xid);
          }
        }
      }
      // 1.2、生失效时间校验
      if (new Date(effective_date).getTime() >= new Date(expiration_date).getTime()) {
        throw '生效日期不能晚于或等于失效日期'
      }
      // 1.3、箱型校验
      if (_isNullOrEmpty(equipment_group_xid)) {
        throw '箱型不能为空'
      }else {
        if (!check_map.get('equipment_group')) {
          var equipmentGroupList = $.queryService.select("equipment_group").eq("equipment_group_xid",equipment_group_xid).findAll("equipment_group_gid");
          if (equipmentGroupList.length > 0) {
            header.equipment_group_gid = equipmentGroupList[0].equipment_group_gid
            var map = common.hashMap();
            map.put(equipment_group_xid,equipmentGroupList[0].equipment_group_gid);
            check_map.put('equipment_group',map);
          }else {
            throw '箱型['+ equipment_group_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('equipment_group').get(equipment_group_xid)) {
            var equipmentGroupList = $.queryService.select("equipment_group").eq("equipment_group_xid",equipment_group_xid).findAll("equipment_group_gid");
            if (equipmentGroupList.length > 0) {
              header.equipment_group_gid = equipmentGroupList[0].equipment_group_gid
              check_map.get('equipment_group').put(equipment_group_xid,equipmentGroupList[0].equipment_group_gid);
            }else {
              throw '箱型['+ equipment_group_xid +']在系统中不存在'
            }
          }else {
            header.equipment_group_gid = check_map.get('equipment_group').get(equipment_group_xid);
          }
        }
      }
      // 1.4、地点校验
      if (_isNullOrEmpty(source_location_xid) || _isNullOrEmpty(dest_location_xid)) {
        throw '始发港和目的港不能为空'
      }
      if (!_isNullOrEmpty(source_location_xid)) {
        // 始发港不为空时，经过上文校验，目的港必然不为空
        if (!check_map.get('location')) {
          var sourceLocationList = $.queryService.select("location").eq("location_xid",source_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
          if (sourceLocationList.length > 0) {
            header.source_location_gid = sourceLocationList[0].location_gid
            var map = common.hashMap();
            map.put(source_location_xid,sourceLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '始发港['+ source_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(source_location_xid)) {
            var sourceLocationList = $.queryService.select("location").eq("location_xid",source_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
            if (sourceLocationList.length > 0) {
              header.source_location_gid = sourceLocationList[0].location_gid
              check_map.get('location').put(source_location_xid,sourceLocationList[0].location_gid);
            }else {
              throw '始发港['+ source_location_xid +']在系统中不存在'
            }
          }else {
            header.source_location_gid = check_map.get('location').get(source_location_xid);
          }
        }
        if (!check_map.get('location')) {
          var destLocationList = $.queryService.select("location").eq("location_xid",dest_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
          if (destLocationList.length > 0) {
            header.dest_location_gid = destLocationList[0].location_gid
            var map = common.hashMap();
            map.put(dest_location_xid,destLocationList[0].location_gid);
            check_map.put('location',map);
          }else {
            throw '目的港['+ dest_location_xid +']在系统中不存在'
          }
        }else {
          if (!check_map.get('location').get(dest_location_xid)) {
            var destLocationList = $.queryService.select("location").eq("location_xid",dest_location_xid).eq("is_active","Y").eq("attribute5","交通港").findAll("location_gid");
            if (destLocationList.length > 0) {
              header.dest_location_gid = destLocationList[0].location_gid
              check_map.get('location').put(dest_location_xid,destLocationList[0].location_gid);
            }else {
              throw '目的港['+ dest_location_xid +']在系统中不存在'
            }
          }else {
            header.dest_location_gid = check_map.get('location').get(dest_location_xid);
          }
        }
      }
      // 获取内陆运费税率
      var tax_rate_list1 = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1","内陆运费").isNotNull("sou3").findAll();
      var tax_rate1 = '0'
      if (tax_rate_list1.length > 0) {
        tax_rate1 = tax_rate_list1[0].sou3;
      }
      // 获取空运提货费税率
      var tax_rate_list2 = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1","空运提货费").isNotNull("sou3").findAll();
      var tax_rate2 = '0'
      if (tax_rate_list2.length > 0) {
        tax_rate2 = tax_rate_list2[0].sou3;
      }
      // 获取起运港单票费用税率
      var tax_rate_list3 = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1","起运港单票费用").isNotNull("sou3").findAll();
      var tax_rate3 = '0'
      if (tax_rate_list3.length > 0) {
        tax_rate3 = tax_rate_list3[0].sou3;
      }

      // 2、检查同一时间、同一承运商是否有重复数据
      var check_same_data_service = $.queryService.select("ocean_rate").eq("servprov_xid",servprov_xid).eq("effective_date",effective_date).eq("expiration_date",expiration_date);

      // 标号
      if (_isNullOrEmpty(rate_geo_desc)) {
        check_same_data_service.isNull("rate_geo_desc");
      }else {
        check_same_data_service.eq("rate_geo_desc",rate_geo_desc);
      }
      // 始发地标识
      if (_isNullOrEmpty(source_location_xid)) {
        check_same_data_service.isNull("source_location_xid");
      }else {
        check_same_data_service.eq("source_location_xid",source_location_xid);
      }
      // 目的地标识
      if (_isNullOrEmpty(dest_location_xid)) {
        check_same_data_service.isNull("dest_location_xid");
      }else {
        check_same_data_service.eq("dest_location_xid",dest_location_xid);
      }
      // 箱型
      if (_isNullOrEmpty(equipment_group_xid)) {
        check_same_data_service.isNull("equipment_group_xid");
      }else {
        check_same_data_service.eq("equipment_group_xid",equipment_group_xid);
      }
      var check_same_data = check_same_data_service.findAll();
      if (check_same_data.length > 0) {
        // 2.1、更新原数据
        var insert_line_list = common.arrayList();
        var update_line_list = common.arrayList();
        for (var k = 0; k < check_same_data.length; k++) {
          // a、查询明细数据
          var rate_geo_gid = check_same_data[k].rate_geo_gid;
          var same_line_data_list = $.queryService.select("ocean_rate_line").eq("rate_geo_gid",rate_geo_gid).findAll();
          var same_line_data_map = common.hashMap();
          for (var l = 0; l < same_line_data_list.length; l++) {
            same_line_data_map.put(same_line_data_list[l].rate_item,same_line_data_list[l]);
          }
          // b、构造明细更新及插表数据、更新头表数据
          var update_service = $.queryService.createUpdate("ocean_rate").eq("rate_geo_gid",rate_geo_gid);
          var update_count = 0;
          if (!_isNullOrEmpty(header.air_lcl_fees) && header.air_lcl_fees != 0 && header.air_lcl_fees != '0'){
            update_count++;
            update_service.set("air_lcl_fees",header.air_lcl_fees);
            if (equipment_group_xid == 'LCL') {
              if (!same_line_data_map.get("内陆运费")) {
                var line_map = common.hashMap();
                line_map.put("rate_geo_gid",rate_geo_gid);
                line_map.put("ocean_rate_id",rate_geo_gid);
                line_map.put("rate_item","内陆运费");
                line_map.put("price",header.air_lcl_fees);
                line_map.put("currency",'CNY');
                line_map.put("tax_rate",tax_rate1);
                insert_line_list.add(line_map);
              }else {
                same_line_data_map.get("内陆运费").price = header.air_lcl_fees;
                update_line_list.add(same_line_data_map.get("内陆运费"));
              }
            }else if (equipment_group_xid == 'AIR') {
              if (!same_line_data_map.get("空运提货费")) {
                var line_map = common.hashMap();
                line_map.put("rate_geo_gid",rate_geo_gid);
                line_map.put("ocean_rate_id",rate_geo_gid);
                line_map.put("rate_item","空运提货费");
                line_map.put("price",header.air_lcl_fees);
                line_map.put("currency",'CNY');
                line_map.put("tax_rate",tax_rate2);
                insert_line_list.add(line_map);
              }else {
                same_line_data_map.get("空运提货费").price = header.air_lcl_fees;
                update_line_list.add(same_line_data_map.get("空运提货费"));
              }
            }else {
              throw '非空运、拼柜，不能录入[拼柜内陆运费/空运提货费]'
            }
          }
          if(!_isNullOrEmpty(header.pol_per_container) && header.pol_per_container != 0 && header.pol_per_container != '0'){
            logmsg('起运港单柜费用暂不录入')
          }
          if(!_isNullOrEmpty(header.pol_per_bl) && header.pol_per_bl != 0 && header.pol_per_bl != '0'){
            update_count++;
            update_service.set("pol_per_bl",header.pol_per_bl)
            if (!same_line_data_map.get("起运港单票费用")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("ocean_rate_id",rate_geo_gid);
              line_map.put("rate_item","起运港单票费用");
              line_map.put("price",header.pol_per_bl);
              line_map.put("currency",'CNY');
              line_map.put("tax_rate",tax_rate3);
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("起运港单票费用").price = header.pol_per_bl;
              update_line_list.add(same_line_data_map.get("起运港单票费用"));
            }
          }
          if(!_isNullOrEmpty(header.sea_fees) && header.sea_fees != 0 && header.sea_fees != '0'){
            if (equipment_group_xid == 'LCL' || equipment_group_xid == 'AIR') {
              throw '空运、拼柜，不能录入[海运费单价]，请录入[海运单票费用]'
            }else {
              update_count++;
              update_service.set("sea_fees",header.sea_fees);
              if (!same_line_data_map.get("海运费单价")) {
                var line_map = common.hashMap();
                line_map.put("rate_geo_gid",rate_geo_gid);
                line_map.put("ocean_rate_id",rate_geo_gid);
                line_map.put("rate_item","海运费单价");
                line_map.put("price",header.sea_fees);
                line_map.put("currency",'USD');
                line_map.put("tax_rate",'0');
                insert_line_list.add(line_map);
              }else {
                same_line_data_map.get("海运费单价").price = header.sea_fees;
                update_line_list.add(same_line_data_map.get("海运费单价"));
              }
            }
          }
          if(!_isNullOrEmpty(header.sea_bl_fees) && header.sea_bl_fees != 0 && header.sea_bl_fees != '0'){
            update_count++;
            update_service.set("sea_bl_fees",header.sea_bl_fees);
            if (equipment_group_xid == 'AIR') {
              if (!same_line_data_map.get("空运费")) {
                var line_map = common.hashMap();
                line_map.put("rate_geo_gid",rate_geo_gid);
                line_map.put("ocean_rate_id",rate_geo_gid);
                line_map.put("rate_item","空运费");
                line_map.put("price",header.sea_bl_fees);
                line_map.put("currency",'USD');
                line_map.put("tax_rate",'0');
                insert_line_list.add(line_map);
              }else {
                same_line_data_map.get("空运费").price = header.sea_bl_fees;
                update_line_list.add(same_line_data_map.get("空运费"));
              }
            }else {
              if (!same_line_data_map.get("海运单票费用")) {
                var line_map = common.hashMap();
                line_map.put("rate_geo_gid",rate_geo_gid);
                line_map.put("ocean_rate_id",rate_geo_gid);
                line_map.put("rate_item","海运单票费用");
                line_map.put("price",header.sea_bl_fees);
                line_map.put("currency",'USD');
                line_map.put("tax_rate",'0');
                insert_line_list.add(line_map);
              }else {
                same_line_data_map.get("海运单票费用").price = header.sea_bl_fees;
                update_line_list.add(same_line_data_map.get("海运单票费用"));
              }
            }
          }
          if(!_isNullOrEmpty(header.pod_per_container) && header.pod_per_container != 0 && header.pod_per_container != '0'){
            if (equipment_group_xid == 'LCL' || equipment_group_xid == 'AIR') {
              throw '空运、拼柜，不能录入[目的港单柜费用]，请录入[目的港单票费用]'
            }else {
              update_count++;
              update_service.set("pod_per_container",header.pod_per_container);
              if (!same_line_data_map.get("目的港单柜费用")) {
                var line_map = common.hashMap();
                line_map.put("rate_geo_gid",rate_geo_gid);
                line_map.put("ocean_rate_id",rate_geo_gid);
                line_map.put("rate_item","目的港单柜费用");
                line_map.put("price",header.pod_per_container);
                line_map.put("currency",'USD');
                line_map.put("tax_rate",'0');
                insert_line_list.add(line_map);
              }else {
                same_line_data_map.get("目的港单柜费用").price = header.pod_per_container;
                update_line_list.add(same_line_data_map.get("目的港单柜费用"));
              }
            }
          }
          if(!_isNullOrEmpty(header.pod_per_bl) && header.pod_per_bl != 0 && header.pod_per_bl != '0'){
            update_count++;
            update_service.set("pod_per_bl",header.pod_per_bl);
            if (!same_line_data_map.get("目的港单票费用")) {
              var line_map = common.hashMap();
              line_map.put("rate_geo_gid",rate_geo_gid);
              line_map.put("ocean_rate_id",rate_geo_gid);
              line_map.put("rate_item","目的港单票费用");
              line_map.put("price",header.pod_per_bl);
              line_map.put("currency",'USD');
              line_map.put("tax_rate",'0');
              insert_line_list.add(line_map);
            }else {
              same_line_data_map.get("目的港单票费用").price = header.pod_per_bl;
              update_line_list.add(same_line_data_map.get("目的港单票费用"));
            }
          }
          if (update_count <= 0) {
            throw '必须录入至少一个费用项的金额'
          }
          if (insert_line_list.length > 0) {
            $.queryService.batchInsert("ocean_rate_line",insert_line_list);
          }
          if (update_line_list.length > 0) {
            $.queryService.batchUpdate("ocean_rate_line",update_line_list,"price");
          }
          update_service.update();
        }
      }else {
        // 3、构造数据，插表，执行费率event;
        var insert_map = common.hashMap();
        var line = common.hashMap();
        var line_rows = common.arrayList();
        insert_map.put("header",header);
        insert_map.put("line",line);
        line.put("rows",line_rows);

        if (!_isNullOrEmpty(header.air_lcl_fees) && header.air_lcl_fees != 0 && header.air_lcl_fees != '0'){
          var line_map = common.hashMap();
          if (equipment_group_xid == 'LCL') {
            line_map.put("rate_item","内陆运费");
            line_map.put("price",header.air_lcl_fees);
            line_map.put("currency",'CNY');
            line_map.put("tax_rate",tax_rate1);
            line_rows.add(line_map);
          }else if (equipment_group_xid == 'AIR') {
            line_map.put("rate_item","空运提货费");
            line_map.put("price",header.air_lcl_fees);
            line_map.put("currency",'CNY');
            line_map.put("tax_rate",tax_rate2);
            line_rows.add(line_map);
          }else {
            throw '非空运、拼柜，不能录入[拼柜内陆运费/空运提货费]'
          }
        }
        if(!_isNullOrEmpty(header.pol_per_container) && header.pol_per_container != 0 && header.pol_per_container != '0'){
          logmsg('起运港单柜费用暂不录入')
        }
        if(!_isNullOrEmpty(header.pol_per_bl) && header.pol_per_bl != 0 && header.pol_per_bl != '0'){
          var line_map = common.hashMap();
          if (equipment_group_xid == 'LCL' || equipment_group_xid == 'AIR') {
            line_map.put("rate_item","起运港单票费用");
            line_map.put("price",header.pol_per_bl);
            line_map.put("currency",'CNY');
            line_map.put("tax_rate",tax_rate3);
            line_rows.add(line_map);
          }else {
            throw '非空运、拼柜，不能录入[起运港单票费用]'
          }
        }
        if(!_isNullOrEmpty(header.sea_fees) && header.sea_fees != 0 && header.sea_fees != '0'){
          var line_map = common.hashMap();
          if (equipment_group_xid == 'LCL' || equipment_group_xid == 'AIR') {
            throw '空运、拼柜，不能录入[海运费单价]，请录入[海运单票费用]'
          }else {
            line_map.put("rate_item","海运费单价");
            line_map.put("price",header.sea_fees);
            line_map.put("currency",'USD');
            line_map.put("tax_rate",'0');
            line_rows.add(line_map);
          }
        }
        if(!_isNullOrEmpty(header.sea_bl_fees) && header.sea_bl_fees != 0 && header.sea_bl_fees != '0'){
          var line_map = common.hashMap();
          if (equipment_group_xid == 'AIR') {
            line_map.put("rate_item","空运费");
            line_map.put("price",header.sea_bl_fees);
            line_map.put("currency",'USD');
            line_map.put("tax_rate",'0');
            line_rows.add(line_map);
          }else {
            line_map.put("rate_item","海运单票费用");
            line_map.put("price",header.sea_bl_fees);
            line_map.put("currency",'USD');
            line_map.put("tax_rate",'0');
            line_rows.add(line_map);
          }
        }
        if(!_isNullOrEmpty(header.pod_per_container) && header.pod_per_container != 0 && header.pod_per_container != '0'){
          var line_map = common.hashMap();
          if (equipment_group_xid == 'LCL' || equipment_group_xid == 'AIR') {
            throw '空运、拼柜，不能录入[目的港单柜费用]，请录入[目的港单票费用]'
          }else {
            line_map.put("rate_item","目的港单柜费用");
            line_map.put("price",header.pod_per_container);
            line_map.put("currency",'USD');
            line_map.put("tax_rate",'0');
            line_rows.add(line_map);
          }
        }
        if(!_isNullOrEmpty(header.pod_per_bl) && header.pod_per_bl != 0 && header.pod_per_bl != '0'){
          var line_map = common.hashMap();
          line_map.put("rate_item","目的港单票费用");
          line_map.put("price",header.pod_per_bl);
          line_map.put("currency",'USD');
          line_map.put("tax_rate",'0');
          line_rows.add(line_map);
        }
        if (line_rows.length <= 0) {
          throw '必须录入至少一个费用项的金额'
        }
        $.queryService.insert("ocean_rateQuery",insert_map);
      }
  }
  logmsg("==========ocean_rateQuery_import========end=======")
  response.code = 'none'
  response.message = '导入完成'
}

//国内费率匹配
common.inland_rate_mate=function ($,order_release,check_map,ignore_servprov_xid) {
    logmsg("=====订单信息为"+common.toJson(order_release))
    if (common.isNullOrEmpty(order_release.early_pickup_date)){
        throw '预计提货时间不能为空'
    }
    if (!common.isNullOrEmpty(order_release.source_location_xid)){
        var check_list = common.arrayList();
        if (!check_map[order_release.source_location_xid]) {
            //没有此类数据
            check_map[order_release.source_location_xid] = $.queryService.select("location").eq("location_xid",order_release.source_location_xid).findAll();
        }
        check_list = check_map[order_release.source_location_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == order_release.source_location_xid) {
                order_release.source_location_gid=check_list[n].location_gid
                order_release.source_location_address=check_list[n].description
                order_release.source_location_contact=check_list[n].attribute2
                order_release.source_location_phone=check_list[n].attribute3
                order_release.source_location_city=check_list[n].city
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的提货地点:'+order_release.source_location_xid
        }
    }else{
        throw '提货地点为空'
    }
    if (!common.isNullOrEmpty(order_release.dest_location_xid)){
        var check_list = common.arrayList();
        if (!check_map[order_release.dest_location_xid]) {
            //没有此类数据
            check_map[order_release.dest_location_xid] = $.queryService.select("location").eq("location_xid",order_release.dest_location_xid).eq("is_active","Y").findAll();
        }
        check_list = check_map[order_release.dest_location_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == order_release.dest_location_xid) {
                order_release.dest_location_gid=check_list[n].location_gid
                order_release.dest_location_address=check_list[n].description
                order_release.dest_location_contact=check_list[n].attribute2
                order_release.dest_location_phone=check_list[n].attribute3
                order_release.dest_location_city=check_list[n].city
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的收货地点:'+order_release.dest_location_xid
        }
    }else{
        throw '收货地点为空'
    }
    if (!common.isNullOrEmpty(order_release.equipment_group_xid)){
        //基础数据校验
        var check_list = common.arrayList();
        if (!check_map[order_release.equipment_group_xid]) {
            //没有此类数据
            check_map[order_release.equipment_group_xid]= $.queryService.select("equipment_groupQuery").eq("equipment_group_xid",order_release.equipment_group_xid).findAll();
        }
        check_list = check_map[order_release.equipment_group_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].equipment_group_xid == order_release.equipment_group_xid) {
                order_release.equipment_group_gid=check_list[n].equipment_group_gid
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的车型:'+order_release.equipment_group_xid
        }
    }else{
        throw '车型为空'
    }
    if (ignore_servprov_xid){
        var attribute=common.get_equipment_para_name($,order_release.equipment_group_xid)
        //忽略承运商条件
        var rate_list=$.queryService.select("inland_transport_rateQuery")
            .gt(attribute,0)
            .eq("source_location_xid",order_release.source_location_xid)
            .eq("dest_location_xid",order_release.dest_location_xid)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
            .orderBy(attribute, "ASC")
            .findAll()
        var rate_geo_gid_list=common.arrayList()
        rate_list.forEach(function (rate){
            rate_geo_gid_list.add(rate.rate_geo_gid)
        })
        var rate_list2=$.queryService.select("inland_transport_rateQuery")
            .gt(attribute,0)
            .eq("source_location_city",order_release.source_location_city)
            .eq("dest_location_city",order_release.dest_location_city)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
            if(rate_geo_gid_list.length){
                    rate_list2=rate_list2.notIn("rate_geo_gid",rate_geo_gid_list).orderBy(attribute, "ASC").findAll()
            }else {
                    rate_list2=rate_list2.orderBy(attribute, "ASC").findAll()
            }
        rate_list.addAll(rate_list2)
        common.sort_by_attribute($,rate_list,attribute,"ASC")
        logmsg("=====费率筛选出的list为"+common.toJson(rate_list))
        return rate_list
    }else{
        //导入匹配新增条件land_rate_label标号
        //先使用点到点匹配
        var rate_list=$.queryService.select("inland_transport_rate_query")
            .eq("equipment_group_xid",order_release.equipment_group_xid)
            .eq("head__source_location_xid",order_release.source_location_xid)
            .eq("head__dest_location_xid",order_release.dest_location_xid)
            .le("head__effective_date",order_release.early_pickup_date)
            .ge("head__expiration_date",order_release.early_pickup_date)
        if (!common.isNullOrEmpty(order_release.land_rate_label)){
          rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label)
        }
        if (!common.isNullOrEmpty(order_release.servprov_xid)){
            rate_list=rate_list.eq("head__servprov_xid",order_release.servprov_xid).findAll()
        }else{
            rate_list=rate_list.findAll()
        }
        if (rate_list.size()==1){
            logmsg("====点到点匹配到费率,费率标识为"+rate_list[0].head__rate_geo_gid)
            //匹配到费率
            order_release.land_rate_id=rate_list[0].head__rate_geo_gid
            order_release.servprov_xid=rate_list[0].head__servprov_xid
            order_release.servprov_gid=rate_list[0].head__servprov_gid
            order_release.land_rate_label=rate_list[0].head__rate_geo_desc
        }else{
            //再使用城市进行匹配
            rate_list=$.queryService.select("inland_transport_rate_query")
                .eq("equipment_group_xid",order_release.equipment_group_xid)
                .eq("head__source_location_city",order_release.source_location_city)
                .eq("head__dest_location_city",order_release.dest_location_city)
                .le("head__effective_date",order_release.early_pickup_date)
                .ge("head__expiration_date",order_release.early_pickup_date)
            if (!common.isNullOrEmpty(order_release.land_rate_label)){
              rate_list=rate_list.eq("head__rate_geo_desc",order_release.land_rate_label)
            }
            if (!common.isNullOrEmpty(order_release.servprov_xid)){
                rate_list=rate_list.eq("head__servprov_xid",order_release.servprov_xid).findAll()
            }else{
                rate_list=rate_list.findAll()
            }
            if (rate_list.size()==1){
                logmsg("====城市到匹配到费率,费率标识为"+rate_list[0].head__rate_geo_gid)
                //匹配到费率
                order_release.land_rate_id=rate_list[0].head__rate_geo_gid
                order_release.servprov_xid=rate_list[0].head__servprov_xid
                order_release.servprov_gid=rate_list[0].head__servprov_gid
                order_release.land_rate_label=rate_list[0].head__rate_geo_desc
            }
        }
        logmsg("=====查到的费率列表为"+common.toJson(rate_list))
        return rate_list
    }

}

//根据车型返回字段名
common.get_equipment_para_name=function ($,equipment_group_xid) {
    var order_by=""
    if (equipment_group_xid=='4M2平板'){
        order_by = '4m2_flat'
    }else if(equipment_group_xid=='6M8平板'){
        order_by = '6m8_flat'
    }else if(equipment_group_xid=='9M6平板'){
        order_by = '9m6_flat'
    }else if(equipment_group_xid=='13M平板'){
        order_by = '13m_flat'
    }else if(equipment_group_xid=='13M75平板'){
        order_by = '13m75_flat'
    }else if(equipment_group_xid=='4M2厢车'){
        order_by = '4m2_box'
    }else if(equipment_group_xid=='6M8厢车'){
        order_by = '6m8_box'
    }else if(equipment_group_xid=='9M6厢车'){
        order_by = '9m6_box'
    }else if(equipment_group_xid=='13M飞翼'){
        order_by = '13m_box'
    }else if(equipment_group_xid=='16M5厢车'){
        order_by = '16m5_box'
    }else if(equipment_group_xid=='17M5厢车'){
        order_by = '17m5_box'
    }else if(equipment_group_xid=='6M8飞翼'||equipment_group_xid=='6M8飞翼车'){
        order_by = '6m8_wing'
    }else if(equipment_group_xid=='9M6飞翼'||equipment_group_xid=='9M6飞翼车'){
        order_by = '9m6_wing'
    }else if(equipment_group_xid=='13M飞翼'||equipment_group_xid=='13M飞翼车'){
        order_by = '13m_wing'
    }else if(equipment_group_xid=='16M5飞翼'){
        order_by = '16m5_wing'
    }else if(equipment_group_xid=='17M5飞翼'){
        order_by = '17m5_wing'
    }else if(equipment_group_xid=='配载'){
        order_by = 'lcl'
    }
    return order_by
}
//根据箱型返回字段名
common.get_box_type_para_name=function ($,equipment_group_xid) {
    var order_by=""
    if (equipment_group_xid=='20GP'){
        order_by = '20gp'
    }else if(equipment_group_xid=='20HZ'){
        order_by = '20hz'
    }else if(equipment_group_xid=='20RE'){
        order_by = '20re'
    }else if(equipment_group_xid=='20RF'){
        order_by = '20rf'
    }else if(equipment_group_xid=='40GP'){
        order_by = '40gp'
    }else if(equipment_group_xid=='40HC'){
        order_by = '40hc'
    }else if(equipment_group_xid=='40HR'){
        order_by = '40hr'
    }else if(equipment_group_xid=='40HZ'){
        order_by = '40hz'
    }else if(equipment_group_xid=='40PC'){
        order_by = '40pc'
    }else if(equipment_group_xid=='40RE'){
        order_by = '40re'
    }else if(equipment_group_xid=='40RF'){
        order_by = '40rf'
    }else if(equipment_group_xid=='45GP'){
        order_by = '45gp'
    }else if(equipment_group_xid=='45HC'){
        order_by = '45hc'
    }else if(equipment_group_xid=='53RF'){
        order_by = '53rf'
    }else if(equipment_group_xid=='LCL'){
        order_by = 'lcl'
    }else if(equipment_group_xid=='AIR'){
        order_by = 'air'
    }else if(equipment_group_xid=='框架箱'){
        order_by = 'large'
    }
    return order_by
}

//国际支架拖车费率匹配
common.road_rate_mate=function ($,order_release,check_map,ignore_servprov_xid) {
    logmsg("=====订单信息为"+common.toJson(order_release))
    if (common.isNullOrEmpty(order_release.early_pickup_date)){
        throw '预计提货时间不能为空'
    }
    if (!common.isNullOrEmpty(order_release.source_location_xid)){
        var check_list = common.arrayList();
        if (!check_map[order_release.source_location_xid]) {
            //没有此类数据
            check_map[order_release.source_location_xid] = $.queryService.select("location").eq("location_xid",order_release.source_location_xid).eq("is_active","Y").findAll();
        }
        check_list = check_map[order_release.source_location_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == order_release.source_location_xid) {
                order_release.source_location_gid=check_list[n].location_gid
                order_release.source_location_address=check_list[n].description
                order_release.source_location_contact=check_list[n].attribute2
                order_release.source_location_phone=check_list[n].attribute3
                order_release.source_location_city=check_list[n].city
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的提货地点:'+order_release.source_location_xid
        }
    }else{
        throw '提货地点为空'
    }
    if (!common.isNullOrEmpty(order_release.pol) && !common.isNullOrEmpty(order_release.pol_gid)){
        var check_list = common.arrayList();
        if (!check_map[order_release.pol]) {
            //没有此类数据
            check_map[order_release.pol] = $.queryService.select("location").eq("location_xid",order_release.pol).eq("is_active","Y").findAll();
        }
        check_list = check_map[order_release.pol];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == order_release.pol) {
                order_release.pol_gid=check_list[n].location_gid
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的起运港:'+order_release.pol
        }
    }else{
        throw '起运港为空'
    }
    if (!common.isNullOrEmpty(order_release.equipment_group_xid)){
        //基础数据校验
        var check_list = common.arrayList();
        if (!check_map[order_release.equipment_group_xid]) {
            //没有此类数据
            check_map[order_release.equipment_group_xid]= $.queryService.select("equipment_groupQuery").eq("equipment_group_xid",order_release.equipment_group_xid).findAll();
        }
        check_list = check_map[order_release.equipment_group_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].equipment_group_xid == order_release.equipment_group_xid) {
                order_release.equipment_group_gid=check_list[n].equipment_group_gid
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的箱型:'+order_release.equipment_group_xid
        }
    }else{
        throw '箱型为空'
    }
    //承运商非空时校验
    if (!common.isNullOrEmpty(order_release.servprov_xid)){
        //基础数据校验
        var check_list = common.arrayList();
        if (!check_map[order_release.servprov_xid]) {
            //没有此类数据
            check_map[order_release.servprov_xid]= $.queryService.select("location").eq("location_xid",order_release.servprov_xid).eq("is_active","Y").findAll();
        }
        check_list = check_map[order_release.servprov_xid];
        var check_flag = true;
        for (var n = 0; n < check_list.length; n++) {
            if (check_list[n].location_xid == order_release.servprov_xid) {
                order_release.servprov_gid=check_list[n].location_gid
                check_flag = false;
                break;
            }
        }
        if (check_flag) {
            throw '系统中不存在的承运商:'+order_release.servprov_xid
        }
    }
    if (_isNullOrEmpty(order_release.inco_term_gid)) {
        throw '贸易条款不能为空'
    }
    // else if (order_release.inco_term_gid.toString().indexOf('F') == 0) {
    //     return common.arrayList();
    // }
    if (order_release.equipment_group_xid=='AIR' || order_release.equipment_group_xid=='LCL'){
        //箱型为这两种的不需要匹配
        return common.arrayList();
    }
    var attribute=common.get_box_type_para_name($,order_release.equipment_group_xid)
    logmsg("=====attribute为"+attribute)
    if (ignore_servprov_xid){
        //忽略承运商条件/没有承运商
        var rate_list=$.queryService.select("oversea_inland_rateQuery")
            .gt(attribute,0)
            .eq("source_location_xid",order_release.source_location_xid)
            .eq("dest_location_xid",order_release.pol)
            .eq("multimodal_transport",order_release.multimodal_transport)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
            .orderBy(attribute, "ASC")
            .findAll()
        logmsg("=====费率筛选出的list为"+common.toJson(rate_list))
        if (rate_list.length==1){
            order_release.trailer_rate_id=rate_list[0].rate_geo_gid
            order_release.trailer_rate_label=rate_list[0].rate_geo_desc
            order_release.servprov_gid=rate_list[0].servprov_gid
            order_release.servprov_xid=rate_list[0].servprov_xid
        }
        return rate_list
    }else{
        //订单有承运商
        var rate_list=$.queryService.select("oversea_inland_rateQuery")
            .gt(attribute,0)
            .eq("source_location_xid",order_release.source_location_xid)
            .eq("dest_location_xid",order_release.pol)
            .eq("servprov_xid",order_release.servprov_xid)
            .eq("multimodal_transport",order_release.multimodal_transport)
            .le("effective_date",order_release.early_pickup_date)
            .ge("expiration_date",order_release.early_pickup_date)
            .orderBy(attribute, "ASC")
            .findAll()
        logmsg("=====查到的费率列表为"+common.toJson(rate_list))
        logmsg("=====rate_list"+rate_list.length)
        if (rate_list.length==1){
            order_release.trailer_rate_id=rate_list[0].rate_geo_gid
            order_release.trailer_rate_label=rate_list[0].rate_geo_desc
            //order_release.servprov_gid=rate_list[0].servprov_gid
            //order_release.servprov_xid=rate_list[0].servprov_xid
        }else{
            rate_list=$.queryService.select("oversea_inland_rateQuery")
                .gt(attribute,0)
                .eq("source_location_xid",order_release.source_location_xid)
                .eq("dest_location_xid",order_release.pol)
                .isNull("servprov_xid")
                .eq("multimodal_transport",order_release.multimodal_transport)
                .le("effective_date",order_release.early_pickup_date)
                .ge("expiration_date",order_release.early_pickup_date)
                .orderBy(attribute, "ASC")
                .findAll()
            if (rate_list.length==1){
                order_release.trailer_rate_id=rate_list[0].rate_geo_gid
                order_release.trailer_rate_label=rate_list[0].rate_geo_desc
            }
        }
        return rate_list
    }

}
// 国际支架localCharge费率匹配
common.local_charge_rate_mate = function ($,tms_order_release,ignore_servprov_gid,check_map){
  logmsg("==========local_charge_rate_mate========start=======");
  var return_list = common.arrayList();
  var inco_term_gid = tms_order_release.inco_term_gid;  //贸易条款;
  var pol_gid = tms_order_release.pol_gid;  //母船起运港GID;
  var pol = tms_order_release.pol;  //母船起运港XID;
  var pod_gid = tms_order_release.pod_gid;  //母船目的港GID;
  var pod = tms_order_release.pod;  //母船目的港XID;
  var equipment_group_gid = tms_order_release.equipment_group_gid;  //箱型GID;
  var equipment_group_xid = tms_order_release.equipment_group_xid;  //箱型XID;
  var early_pickup_date = tms_order_release.early_pickup_date;  //预计提货日期;
  var servprov_gid = tms_order_release.servprov_gid;  //承运商GID;
  var servprov_xid = tms_order_release.servprov_xid;  //承运商XID;

  // 1、数据校验
  // 1.1、贸易条款非空、F条款退出方法
  if (_isNullOrEmpty(inco_term_gid)) {
    throw '贸易条款不能为空'
  }else if (inco_term_gid.toString().indexOf('F') == 0) {
    return return_list;
  }
  // 1.2、箱型非空、AIR/LCL退出方法
  if (_isNullOrEmpty(equipment_group_xid) || _isNullOrEmpty(equipment_group_gid)) {
    throw '箱型不能为空'
  }else if (equipment_group_xid=='AIR' || equipment_group_xid=='LCL') {
    return return_list;
  }
  // 1.3、起运港非空、基础数据校验
  if (_isNullOrEmpty(pol) || _isNullOrEmpty(pol_gid)) {
    throw '起运港不能为空'
  }else {
    if (!check_map.get(pol)) {
      var locList = $.queryService.select("location").eq("location_xid",pol).findAll();
      if (locList.length <= 0) {
        throw '起运港['+ pol +']不存在，请先维护交通港数据'
      }else {
        check_map.put(pol,locList);
      }
    }
  }
  // 1.4、目的港非空、基础数据校验
  if (_isNullOrEmpty(pod) || _isNullOrEmpty(pod_gid)) {
    //throw '目的港不能为空'
  }else {
    if (!check_map.get(pod)) {
      var locList = $.queryService.select("location").eq("location_xid",pod).findAll();
      if (locList.length <= 0) {
        throw '目的港['+ pod +']不存在，请先维护交通港数据'
      }else {
        check_map.put(pod,locList);
      }
    }
  }
  // 1.5、箱型非空、基础数据校验
  if (_isNullOrEmpty(equipment_group_xid) || _isNullOrEmpty(equipment_group_gid)) {
    throw '箱型不能为空'
  }else {
    if (!check_map.get(equipment_group_xid)) {
      var locList = $.queryService.select("equipment_group").eq("equipment_group_xid",equipment_group_xid).findAll();
      if (locList.length <= 0) {
        throw '箱型['+ equipment_group_xid +']不存在'
      }else {
        check_map.put(equipment_group_xid,locList);
      }
    }
  }
  // 1.6、预计提货时间非空
  if (_isNullOrEmpty(early_pickup_date)) {
    throw '预计提货时间不能为空'
  }
  // 2、匹配费率
  logmsg("====是否为导入匹配"+ignore_servprov_gid)
  if (ignore_servprov_gid) {
    // 2.1、自动筛选逻辑
    var local_charge_rate_list=common.arrayList()
    var local_charge_rate_list1 = $.queryService.select("local_charge_rate")
                                    .eq("source_location_gid",pol_gid) //始发地
                                    .eq("dest_location_gid",pod_gid) //目的地
                                    .eq("equipment_group_gid",equipment_group_gid)  //箱型
                                    .le('effective_date',early_pickup_date)  ///预计提货时间
                                    .ge('expiration_date',early_pickup_date)  //预计提货时间
                                    .findAll();
    if (local_charge_rate_list1.length){
        local_charge_rate_list.addAll(local_charge_rate_list1)
    }
    var local_charge_rate_list2 = $.queryService.select("local_charge_rate")
          .eq("source_location_gid",pol_gid) //始发地
          .isNull("dest_location_gid")
          .eq("equipment_group_gid",equipment_group_gid)  //箱型
          .le('effective_date',early_pickup_date)  ///预计提货时间
          .ge('expiration_date',early_pickup_date)  //预计提货时间
          .findAll();
    if (local_charge_rate_list2.length){
          local_charge_rate_list.addAll(local_charge_rate_list2)
    }
    if (local_charge_rate_list.length){
        logmsg("====自动筛选的localcharge费率为"+common.toJson(local_charge_rate_list))
        local_charge_rate_list=common.get_min_local_charge_rate_list($,local_charge_rate_list,"local")
    }
    return local_charge_rate_list;
  }else {
    // 2.2、订单导入逻辑
    logmsg("===目的港是否为空"+common.isNullOrEmpty(pod))
    if(common.isNullOrEmpty(pod)){
        logmsg("目的港为空")
        //目的港为空
        var local_charge_rate_list = $.queryService.select("local_charge_rate")
            .eq("source_location_gid",pol_gid) //始发地
            .isNull("dest_location_gid")
            .eq("equipment_group_gid",equipment_group_gid)  //箱型
            .le('effective_date',early_pickup_date)  ///预计提货时间
            .ge('expiration_date',early_pickup_date)  //预计提货时间
            .findAll();
        if (local_charge_rate_list.length){
            local_charge_rate_list=common.get_min_local_charge_rate_list($,local_charge_rate_list,"local")
            if (local_charge_rate_list.length==1){
              tms_order_release.local_charge_rate_id=local_charge_rate_list[0].rate_geo_gid
              tms_order_release.local_charge_rate_label=local_charge_rate_list[0].rate_geo_desc
            }
        }
    }else{
        //目的港不为空
        logmsg("===目的港不为空")
        var local_charge_rate_list = $.queryService.select("local_charge_rate")
            .eq("source_location_gid",pol_gid) //始发地
            .eq("dest_location_gid",pod_gid) //目的地
            .eq("equipment_group_gid",equipment_group_gid)  //箱型
            .le('effective_date',early_pickup_date)  ///预计提货时间
            .ge('expiration_date',early_pickup_date)  //预计提货时间
            .findAll();
        if (local_charge_rate_list.length){
            logmsg("====使用目的港匹配local费率了")
            local_charge_rate_list=common.get_min_local_charge_rate_list($,local_charge_rate_list,"local")
            logmsg("====local_charge_rate_list为"+local_charge_rate_list)
            tms_order_release.local_charge_rate_id=local_charge_rate_list[0].rate_geo_gid
            tms_order_release.local_charge_rate_label=local_charge_rate_list[0].rate_geo_desc
        }else{
            //使用目的港匹配不到则使用目的港为null的进行匹配
            local_charge_rate_list = $.queryService.select("local_charge_rate")
                .eq("source_location_gid",pol_gid) //始发地
                .isNull("dest_location_gid")
                .eq("equipment_group_gid",equipment_group_gid)  //箱型
                .le('effective_date',early_pickup_date)  ///预计提货时间
                .ge('expiration_date',early_pickup_date)  //预计提货时间
                .findAll();
            if (local_charge_rate_list.length){
                local_charge_rate_list=common.get_min_local_charge_rate_list($,local_charge_rate_list,"local")
                if (local_charge_rate_list.length==1){
                  tms_order_release.local_charge_rate_id=local_charge_rate_list[0].rate_geo_gid
                  tms_order_release.local_charge_rate_label=local_charge_rate_list[0].rate_geo_desc
                }
            }
        }
    }
  }
  logmsg("==========local_charge_rate_mate========end=========");
}

// 国际海运费率匹配
common.ocean_rate_mate = function ($,tms_order_release,ignore_servprov_gid,check_map,data_source){
  logmsg("==========ocean_rate_mate========start=======");
  var return_list = common.arrayList(); //空数组返回
  var inco_term_gid = tms_order_release.inco_term_gid;  //贸易条款;
  var pol_gid = tms_order_release.pol_gid;  //母船起运港GID;
  var pol = tms_order_release.pol;  //母船起运港XID;
  var pod_gid = tms_order_release.pod_gid;  //母船目的港GID;
  var pod = tms_order_release.pod;  //母船目的港XID;
  var equipment_group_gid = tms_order_release.equipment_group_gid;  //箱型GID;
  var equipment_group_xid = tms_order_release.equipment_group_xid;  //箱型XID;
  var early_pickup_date = tms_order_release.early_pickup_date;  //预计提货日期;
  var servprov_gid = tms_order_release.servprov_gid;  //承运商GID;
  var servprov_xid = tms_order_release.servprov_xid;  //承运商XID;

  // 1、数据校验
  // 1.0、贸易条款非空、F条款退出方法
  if (_isNullOrEmpty(inco_term_gid)) {
    throw '贸易条款不能为空'
  }else if (inco_term_gid.toString().indexOf('F') == 0) {
    return return_list;
  }

  // 1.1、起运港非空、基础数据校验
  if (_isNullOrEmpty(pol) || _isNullOrEmpty(pol_gid)) {
    throw '起运港不能为空'
  }else {
    if (!check_map.get(pol)) {
      var locList = $.queryService.select("location").eq("location_xid",pol).eq("is_active","Y").findAll();
      if (locList.length <= 0) {
        throw '起运港['+ pol +']不存在，请先维护交通港数据'
      }else {
        check_map.put(pol,locList);
      }
    }
  }
  // 1.2、目的港非空、基础数据校验
  if (_isNullOrEmpty(pod) || _isNullOrEmpty(pod_gid)) {
    throw '目的港不能为空'
  }else {
    if (!check_map.get(pod)) {
      var locList = $.queryService.select("location").eq("location_xid",pod).eq("is_active","Y").findAll();
      if (locList.length <= 0) {
        throw '目的港['+ pod +']不存在，请先维护交通港数据'
      }else {
        check_map.put(pod,locList);
      }
    }
  }
  // 1.3、箱型非空、基础数据校验
  if (_isNullOrEmpty(equipment_group_xid) || _isNullOrEmpty(equipment_group_gid)) {
    throw '箱型不能为空'
  }else {
    if (!check_map.get(equipment_group_xid)) {
      var locList = $.queryService.select("equipment_group").eq("equipment_group_xid",equipment_group_xid).findAll();
      if (locList.length <= 0) {
        throw '箱型['+ equipment_group_xid +']不存在'
      }else {
        check_map.put(equipment_group_xid,locList);
      }
    }
  }
  // 1.4、预计提货时间非空
  if (_isNullOrEmpty(early_pickup_date)) {
    throw '预计提货时间不能为空'
  }
  // 2、匹配费率
  if (ignore_servprov_gid) {
    // 2.1、忽略承运商匹配条件
    var ocean_rate_list = $.queryService.select("ocean_rate")
                                    .eq("source_location_gid",pol_gid) //始发地
                                    .eq("dest_location_gid",pod_gid) //目的地
                                    .eq("equipment_group_gid",equipment_group_gid)  //箱型
                                    .le('effective_date',early_pickup_date)  ///预计提货时间
                                    .ge('expiration_date',early_pickup_date)  //预计提货时间
                                    // .orderBy("sea_fees","ASC") //海运费单价
                                    // .orderBy("sea_bl_fees","ASC")  //海运单票费用/空运费
        if(data_source=='import' && !common.isNullOrEmpty(tms_order_release.ocean_rate_label)){
           //导入的时候如果海运费表标号不为空则使用此条件查询
          ocean_rate_list=ocean_rate_list.eq("rate_geo_desc",tms_order_release.ocean_rate_label).findAll();
        }else{
          ocean_rate_list=ocean_rate_list.findAll();
        }

    if (ocean_rate_list.length){
        ocean_rate_list=common.get_min_local_charge_rate_list($,ocean_rate_list,"ocean")
        if (ocean_rate_list.length==1){
          tms_order_release.ocean_rate_id=ocean_rate_list[0].rate_geo_gid
          tms_order_release.ocean_rate_label=ocean_rate_list[0].rate_geo_desc
          tms_order_release.servprov_gid=ocean_rate_list[0].servprov_gid
          tms_order_release.servprov_xid=ocean_rate_list[0].servprov_xid
        }
    }
    return ocean_rate_list;
  }else {
    // 2.2、不忽略承运商匹配条件
    if (!_isNullOrEmpty(servprov_xid)) {
      // 2.2.1、承运商非空时基础数据校验
      if (!check_map.get(servprov_xid)) {
        var locList = $.queryService.select("location").eq("location_xid",servprov_xid).eq("is_active","Y").findAll();
        if (locList.length <= 0) {
          throw '承运商['+ servprov_xid +']不存在'
        }else {
          check_map.put(servprov_xid,locList);
        }
      }
      // 2.2.2、按承运商匹配费率
      var ocean_rate_list = $.queryService.select("ocean_rate")
                                      .eq("source_location_gid",pol_gid) //始发地
                                      .eq("dest_location_gid",pod_gid) //目的地
                                      .eq("equipment_group_gid",equipment_group_gid)  //箱型
                                      .eq("servprov_gid",servprov_gid)  //承运商
                                      .le('effective_date',early_pickup_date)  ///预计提货时间
                                      .ge('expiration_date',early_pickup_date)  //预计提货时间
                                      // .orderBy("sea_fees","ASC") //海运费单价
                                      // .orderBy("sea_bl_fees","ASC")  //海运单票费用/空运费
        if(data_source=='import' && !common.isNullOrEmpty(tms_order_release.ocean_rate_label)){
          //导入的时候如果海运费表标号不为空则使用此条件查询
          ocean_rate_list=ocean_rate_list.eq("rate_geo_desc",tms_order_release.ocean_rate_label).findAll();
        }else{
          ocean_rate_list=ocean_rate_list.findAll();
        }
        if (ocean_rate_list.length){
            ocean_rate_list=common.get_min_local_charge_rate_list($,ocean_rate_list,"ocean")
            if (ocean_rate_list.length==1){
              tms_order_release.ocean_rate_id=ocean_rate_list[0].rate_geo_gid
              tms_order_release.ocean_rate_label=ocean_rate_list[0].rate_geo_desc
              tms_order_release.servprov_gid=ocean_rate_list[0].servprov_gid
              tms_order_release.servprov_xid=ocean_rate_list[0].servprov_xid
            }
        }
      return ocean_rate_list;
    }else {
      // 2.2.3、不按承运商匹配费率
      var ocean_rate_list = $.queryService.select("ocean_rate")
                                      .eq("source_location_gid",pol_gid) //始发地
                                      .eq("dest_location_gid",pod_gid) //目的地
                                      .eq("equipment_group_gid",equipment_group_gid)  //箱型
                                      .le('effective_date',early_pickup_date)  ///预计提货时间
                                      .ge('expiration_date',early_pickup_date)  //预计提货时间
                                      // .orderBy("sea_fees","ASC") //海运费单价
                                      // .orderBy("sea_bl_fees","ASC")  //海运单票费用/空运费
        if(data_source=='import' && !common.isNullOrEmpty(tms_order_release.ocean_rate_label)){
          //导入的时候如果海运费表标号不为空则使用此条件查询
          ocean_rate_list=ocean_rate_list.eq("rate_geo_desc",tms_order_release.ocean_rate_label).findAll();
        }else{
          ocean_rate_list=ocean_rate_list.findAll();
        }
        if (ocean_rate_list.length){
            ocean_rate_list=common.get_min_local_charge_rate_list($,ocean_rate_list,"ocean")
            if (ocean_rate_list.length==1){
              tms_order_release.ocean_rate_id=ocean_rate_list[0].rate_geo_gid
              tms_order_release.ocean_rate_label=ocean_rate_list[0].rate_geo_desc
              tms_order_release.servprov_gid=ocean_rate_list[0].servprov_gid
              tms_order_release.servprov_xid=ocean_rate_list[0].servprov_xid
            }
        }
      return ocean_rate_list;
    }
  }
  logmsg("==========ocean_rate_mate========end=========");
}
//按照attribute排序
common.sort_by_attribute=function ($,list,attribute,sort) {
    for (var i = 0; i < list.size() - 1; i++) {
        for (var j = 0; j < list.size() - i - 1; j++) {
            var obj1 = list[j];
            var obj2 = list[j + 1];
            logmsg("=====obj1"+obj1[attribute])
            logmsg("=====obj2"+obj2[attribute])
            if (sort=='ASC'){
                if (parseInt(obj1[attribute]) > parseInt(obj2[attribute])){
                    list[j]=obj2;
                    list[j+1]=obj1;
                }
            }else{
                if (parseInt(obj1[attribute]) < parseInt(obj2[attribute])){
                    list[j]=obj2;
                    list[j+1]=obj1;
                }
            }

        }
    }
}
//国内勾选费率确认
actions.inland_rate_dataSubmit=function ($,ns,request, response) {
    var aux = request.body.aux;
    var inland_rate_data= aux.inland_rate_data
    logmsg("=====inland_rate_data"+common.toJson(inland_rate_data))
    var rows=aux.rows
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row){
        order_release_gid_list.add(row.order_release_gid)
    })
    var count=0
    var land_rate_id=null
    var land_rate_label=null
    var servprov_xid=null
    inland_rate_data.rows.forEach(function (data) {
            if (data.isSelected){
                count++
                land_rate_id=data.rate_geo_gid
                land_rate_label=data.rate_geo_desc
                servprov_xid=data.servprov_xid
            }
    })
    if (count!=1){
        throw '只能勾选一条费率数据'
    }
    $.queryService.createUpdate("tms_order_release").in("order_release_gid", order_release_gid_list)
        .set("land_rate_id",land_rate_id)
        .set("land_rate_label",land_rate_label)
        .set("servprov_xid",servprov_xid)
        .set("servprov_gid","TRINA."+servprov_xid)
        .update()
    response.message='更新成功'
}
//自动筛选费率按钮
actions.inland_auto_select_contracts = function ($, namespace, request, response) {
    var rows = request.body.aux.rows
    logmsg("====rows[0]"+common.toJson(rows))
    var inland_rate_list=common.inland_rate_mate($,rows[0],common.hashMap(),true)
    logmsg("=====inland_rate_list为"+common.toJson(inland_rate_list))

    response.code = 'dataset_set'
    response.data = common.createDataset(
        {
            name: 'inland_rate_data',
            value: {
                rows: inland_rate_list
            }
        }
    )


}

//国内陆运费率人工新增时，自动获取对应费用项税率
actions.inland_rate_get_tax_rate = function ($, namespace, request, response) {
  // 获取单车运费税率
  var tax_rate_list = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1","单车运费").isNotNull("sou3").findAll();
  var tax_rate = '0'
  if (tax_rate_list.length > 0) {
    tax_rate = tax_rate_list[0].sou3;
  }

  response.setCode('dataset')
  response.appendData({
      name: 'inland_transport_rateQueryPage',
      value: {
        'tax_rate1':tax_rate
      }
    });
}
//国际拖车费率人工新增时，自动获取对应费用项税率
actions.oversea_inland_rate_get_tax_rate = function ($, namespace, request, response) {
  // 获取单车运费税率
  var tax_rate_list = $.queryService.select("tms_base_model").isNull("is_active").eq("query_type","COST_TYPE_FOR_ZHIJIA").eq("sou1","内陆运费").isNotNull("sou3").findAll();
  var tax_rate = '0'
  if (tax_rate_list.length > 0) {
    tax_rate = tax_rate_list[0].sou3;
  }

  response.setCode('dataset')
  response.appendData({
      name: 'oversea_inland_rateQueryPage',
      value: {
        'tax_rate1':tax_rate
      }
    });
}
//local_charge费率和海运费率排序的公共方法
common.get_min_local_charge_rate_list=function ($,list,type){
    if (type=='local'){
        list.forEach(function (item){
            var count=parseFloat(item.customs_charges)+parseFloat(item.thc)+parseFloat(item.booking_fees)+parseFloat(item.doc_fees)+parseFloat(item.seal_fees)
                +parseFloat(item.vgm)+parseFloat(item.manifest_fees)+parseFloat(item.security_fees)
            logmsg("====查询的local费率总和为"+count)
            item.put("calculate",count)
        })
    }else if(type=='ocean'){
        list.forEach(function (item){
            var count=parseFloat(item.air_lcl_fees)+parseFloat(item.pol_per_container)+parseFloat(item.pol_per_bl)+parseFloat(item.sea_fees)+parseFloat(item.sea_bl_fees)
                +parseFloat(item.pod_per_container)+parseFloat(item.pod_per_bl)
            logmsg("====查询的local费率总和为"+count)
            item.put("calculate",count)
        })
    }
    var length=list.size()
    for (var i = 0; i < length - 1; i++) {
        for (var j = 0; j < length - i - 1; j++) {
            var obj1 = list[j];
            var obj2 = list[j + 1];
            if (parseFloat(obj1.calculate) > parseFloat(obj2.calculate)){
                list[j]=obj2;
                list[j+1]=obj1;
            }
        }
    }
    logmsg("===排序后的list为"+common.toJson(list))
    return list;
}
