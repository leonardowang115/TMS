function logmsg(msg){
  common.getLogger("********rate_event.js********").info(msg)
}

// 支架海运费率queryInsert/Update事件
eventHandlers.ocean_rateQuery_before = function ($, event) {
  logmsg("========ocean_rateQuery_before============start=========")
  var data = event.data.data;
  var header=data.header
  var lines=data.line.rows
  logmsg("========header========" + header);
  logmsg("========lines========" + lines);

  if (lines.length <= 0) {
    throw '请录入明细数据'
  }

  // 0、校验
  // 0.1、判断生失效时间大小
  if (_isNullOrEmpty(header.effective_date)) {
    throw '生效日期不能为空'
  }
  if (_isNullOrEmpty(header.expiration_date)) {
    throw '失效日期不能为空'
  }
  if (new Date(header.effective_date).getTime() >= new Date(header.expiration_date).getTime()) {
    throw '生效时间不能大于等于失效日期'
  }

  // 1、判断有无主键，无则新增有则继续
  if(_isNullOrEmpty(header.rate_geo_gid)){
    if (_isNullOrEmpty(header.servprov_gid) || _isNullOrEmpty(header.servprov_xid)) {
      throw '承运商不能为空'
    }else {
      var rateGeoXidIndexList=$.queryService.select("ocean_rate").eq("servprov_gid",header.servprov_gid).orderBy("rate_geo_gid", "DESC").findAll("rate_geo_gid");
      if (rateGeoXidIndexList.length > 0) {
        logmsg("========rate_geo_xid========" + header.rate_geo_xid);
        var rateGeoXidIndexData = rateGeoXidIndexList[0].rate_geo_gid.toString().split('-');
        var rateGeoXidIndex = parseInt(rateGeoXidIndexData[rateGeoXidIndexData.length-1]) + 1;
        header.rate_geo_xid = header.servprov_xid + '-' + common.PrefixInteger(rateGeoXidIndex,6);
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }else {
        header.rate_geo_xid = header.servprov_xid + '-000001';
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }
    }
  }
  logmsg("========rate_geo_gid========" + header.rate_geo_gid);
  logmsg("========rate_geo_xid========" + header.rate_geo_xid);
  header.ocean_rate_id = header.rate_geo_gid;
  if (_isNullOrEmpty(header.equipment_group_gid) || _isNullOrEmpty(header.equipment_group_xid)) {
    throw '箱型不能为空'
  }
  // 2、循环明细判断费用项唯一，且更新至头表上
  // 头表价格字段先清0
  header.air_lcl_fees = null;
  header.pol_per_container = null;
  header.pol_per_bl = null;
  header.sea_fees = null;
  header.sea_bl_fees = null;
  header.pod_per_container = null;
  header.pod_per_bl = null;
  var check_rate_item = common.hashMap();
  for (var i = 0; i < lines.length; i++) {
    lines[i].ocean_rate_id = header.rate_geo_gid;
    var rate_item = lines[i].rate_item;
    // 2.1、非空校验
    if (_isNullOrEmpty(rate_item)) {
      throw '费用明细的费用类型不能为空';
    }
    if (_isNullOrEmpty(lines[i].price) || lines[i].price == 0) {
      throw '费用明细的价格不能为空或为0';
    }
    if (_isNullOrEmpty(lines[i].currency)) {
      throw '费用明细的币种不能为空';
    }
    // 2.2、费用类型唯一性校验
    if (!check_rate_item.get(rate_item)) {
      check_rate_item.put(rate_item,1);
    }else {
      throw '请勿重复录入费用项['+ rate_item +']'
    }

    if (rate_item == '内陆运费') {
      if (header.equipment_group_gid != 'TRINA.AIR' && header.equipment_group_gid != 'TRINA.LCL') {
        throw '非空运、拼柜，不能录入[内陆运费]'
      }else if (header.equipment_group_gid == 'TRINA.AIR') {
        throw '空运请录入[空运提货费]'
      }
      // 处理：
      header.air_lcl_fees = lines[i].price;
      lines[i].is_rate_bs= '0';
    }else if (rate_item == '空运提货费') {
      if (header.equipment_group_gid != 'TRINA.AIR') {
        throw '非空运，不能录入[空运提货费]'
      }
      // 处理：
      header.air_lcl_fees = lines[i].price;
      lines[i].is_rate_bs= '1';
    }/*else if (rate_item == '起运港单柜费用') {
      if (header.equipment_group_gid == 'TRINA.AIR' || header.equipment_group_gid == 'TRINA.LCL') {
        throw '空运、拼柜，不能录入内陆运费'
      }
    }*/else if (rate_item == '起运港单票费用') {
      if (header.equipment_group_gid != 'TRINA.AIR' && header.equipment_group_gid != 'TRINA.LCL') {
        throw '非空运、拼柜，不能录入[起运港单票费用]'
      }
      // 处理：
      header.pol_per_bl = lines[i].price;
      lines[i].is_rate_bs= '1';
    }else if (rate_item == '海运费单价') {
      if (header.equipment_group_gid == 'TRINA.AIR' || header.equipment_group_gid == 'TRINA.LCL') {
        throw '空运、拼柜，不能录入[海运费单价]，请录入[海运单票费用]'
      }
      // 处理：
      header.sea_fees = lines[i].price;
      lines[i].is_rate_bs= '0';
    }else if (rate_item == '海运单票费用') {
      if (header.equipment_group_gid == 'TRINA.AIR') {
        throw '空运，不能录入[海运单票费用]，请录入[空运费]'
      }
      // 处理：
      header.sea_bl_fees = lines[i].price;
      lines[i].is_rate_bs= '1';
    }else if (rate_item == '空运费') {
      if (header.equipment_group_gid != 'TRINA.AIR') {
        throw '非空运，不能录入[空运费]，请录入[海运单票费用]'
      }
      // 处理：
      header.sea_bl_fees = lines[i].price;
      lines[i].is_rate_bs= '1';
    }else if (rate_item == '目的港单柜费用') {
      if (header.equipment_group_gid == 'TRINA.AIR' || header.equipment_group_gid == 'TRINA.LCL') {
        throw '空运、拼柜，不能录入[目的港单柜费用]，请录入[目的港单票费用]'
      }
      // 处理：
      header.pod_per_container = lines[i].price;
      lines[i].is_rate_bs= '0';
    }else if (rate_item == '目的港单票费用') {
      // 处理：
      header.pod_per_bl = lines[i].price;
      lines[i].is_rate_bs= '1';
    }else {
      throw '支架海运费率不能录入['+ rate_item +']';
    }
  }
  logmsg("========ocean_rateQuery_before============end=========")
}

// 支架国内陆运费率queryInsert/Update事件
eventHandlers.inland_transport_rateQuery_before = function ($, event) {
  logmsg("========inland_transport_rateQuery_before============start=========")
  var data = event.data.data;
  var header=data.header
  var lines=data.line.rows
  logmsg("========header=====1===" + header);
  logmsg("========lines=====1===" + lines);

  if (lines.length <= 0) {
    throw '请录入明细数据'
  }

  // 0、校验
  // 0.1、判断生失效时间大小
  if (_isNullOrEmpty(header.effective_date)) {
    throw '生效日期不能为空'
  }
  if (_isNullOrEmpty(header.expiration_date)) {
    throw '失效日期不能为空'
  }
  if (new Date(header.effective_date).getTime() >= new Date(header.expiration_date).getTime()) {
    throw '生效时间不能大于等于失效日期'
  }

  // 1、判断有无主键，无则新增有则继续
  if(_isNullOrEmpty(header.rate_geo_gid)){
    if (_isNullOrEmpty(header.servprov_gid) || _isNullOrEmpty(header.servprov_xid)) {
      throw '承运商不能为空'
    }else {
      var rateGeoXidIndexList=$.queryService.select("inland_transport_rate").eq("servprov_gid",header.servprov_gid).orderBy("rate_geo_gid", "DESC").findAll("rate_geo_gid");
      if (rateGeoXidIndexList.length > 0) {
        logmsg("========rate_geo_xid========" + header.rate_geo_xid);
        var rateGeoXidIndexData = rateGeoXidIndexList[0].rate_geo_gid.toString().split('-');
        var rateGeoXidIndex = parseInt(rateGeoXidIndexData[rateGeoXidIndexData.length-1]) + 1;
        header.rate_geo_xid = header.servprov_xid + '-' + common.PrefixInteger(rateGeoXidIndex,6);
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }else {
        header.rate_geo_xid = header.servprov_xid + '-000001';
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }
    }
  }
  logmsg("========rate_geo_gid========" + header.rate_geo_gid);
  logmsg("========rate_geo_xid========" + header.rate_geo_xid);
  // 2、循环明细判断费用项唯一，且更新至头表上
  // 头表价格字段先清0
  header.put('4m2_flat',null);
  header.put('6m8_flat',null);
  header.put('9m6_flat',null);
  header.put('13m_flat',null);
  header.put('13m75_flat',null);
  header.put('17m5_flat',null);
  header.put('4m2_box',null);
  header.put('6m8_box',null);
  header.put('9m6_box',null);
  header.put('13m_box',null);
  header.put('16m5_box',null);
  header.put('17m5_box',null);
  header.put('6m8_wing',null);
  header.put('9m6_wing',null);
  header.put('13m_wing',null);
  header.put('16m5_wing',null);
  header.put('17m5_wing',null);
  header.lcl = null;
  var check_equipment_group = common.hashMap();
  for (var i = 0; i < lines.length; i++) {
    lines[i].land_rate_id = header.rate_geo_gid;
    lines[i].rate_item = '单车运费';
    var equipment_group_gid = lines[i].equipment_group_gid;
    var equipment_group_xid = lines[i].equipment_group_xid;
    // 2.1、非空校验
    if (_isNullOrEmpty(equipment_group_gid)) {
      throw '费用明细的车型不能为空';
    }
    if (_isNullOrEmpty(lines[i].price) || lines[i].price == 0) {
      throw '费用明细的价格不能为空或为0';
    }
    var price = lines[i].price;
    if (_isNullOrEmpty(lines[i].currency)) {
      throw '费用明细的币种不能为空';
    }
    // 2.2、费用类型唯一性校验
    if (!check_equipment_group.get(equipment_group_gid)) {
      check_equipment_group.put(equipment_group_gid,1);
    }else {
      throw '请勿重复录入车型['+ equipment_group_xid +']的单车运费'
    }
    if (equipment_group_xid == '4M2平板') {
      header.put('4m2_flat',price);
    }else if (equipment_group_xid == '6M8平板') {
      header.put('6m8_flat',price);
    }else if (equipment_group_xid == '9M6平板') {
      header.put('9m6_flat',price);
    }else if (equipment_group_xid == '13M平板') {
      header.put('13m_flat',price);
    }else if (equipment_group_xid == '13M75平板') {
      header.put('13m75_flat',price);
    }else if (equipment_group_xid == '17M5平板') {
      header.put('17m5_flat',price);
    }else if (equipment_group_xid == '4M2厢车') {
      header.put('4m2_box',price);
    }else if (equipment_group_xid == '6M8厢车') {
      header.put('6m8_box',price);
    }else if (equipment_group_xid == '9M6厢车') {
      header.put('9m6_box',price);
    }else if (equipment_group_xid == '13M厢车') {
      header.put('13m_box',price);
    }else if (equipment_group_xid == '16M5厢车') {
      header.put('16m5_box',price);
    }else if (equipment_group_xid == '17M5厢车') {
      header.put('17m5_box',price);
    }else if (equipment_group_xid == '6M8飞翼') {
      header.put('6m8_wing',price);
    }else if (equipment_group_xid == '9M6飞翼') {
      header.put('9m6_wing',price);
    }else if (equipment_group_xid == '13M飞翼') {
      header.put('13m_wing',price);
    }else if (equipment_group_xid == '16M5飞翼') {
      header.put('16m5_wing',price);
    }else if (equipment_group_xid == '17M5飞翼') {
      header.put('17m5_wing',price);
    }else if (equipment_group_xid == '配载') {
      header.lcl = price;
    }else {
      throw '请选择正确的车型'
    }
  }
  logmsg("========inland_transport_rateQuery_before============end=========")
}

// 国际localCharge费率queryInsert/Update事件
eventHandlers.local_charge_rateQuery_before = function ($, event) {
  logmsg("========local_charge_rateQuery_before============start=========")
  var data = event.data.data;
  var header=data.header
  var lines=data.line.rows
  logmsg("========header========" + header);
  logmsg("========lines========" + lines);

  if (lines.length <= 0) {
    throw '请录入明细数据'
  }

  // 0、校验
  // 0.1、判断生失效时间大小
  if (_isNullOrEmpty(header.effective_date)) {
    throw '生效日期不能为空'
  }
  if (_isNullOrEmpty(header.expiration_date)) {
    throw '失效日期不能为空'
  }
  if (new Date(header.effective_date).getTime() >= new Date(header.expiration_date).getTime()) {
    throw '生效时间不能大于等于失效日期'
  }

  // 1、判断有无主键，无则新增有则继续
  if(_isNullOrEmpty(header.rate_geo_gid)){
    var rateGeoXidIndexList=$.queryService.select("local_charge_rate").llike("rate_geo_xid", "localCharge-").orderBy("rate_geo_gid", "DESC").findAll("rate_geo_gid");
    if (rateGeoXidIndexList.length > 0) {
      logmsg("========rate_geo_xid========" + header.rate_geo_xid);
      var rateGeoXidIndexData = rateGeoXidIndexList[0].rate_geo_gid.toString().split('-');
      var rateGeoXidIndex = parseInt(rateGeoXidIndexData[rateGeoXidIndexData.length-1]) + 1;
      header.rate_geo_xid = 'localCharge-' + common.PrefixInteger(rateGeoXidIndex,6);
      header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
    }else {
      header.rate_geo_xid = 'localCharge-000001';
      header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
    }
  }
  logmsg("========rate_geo_gid========" + header.rate_geo_gid);
  logmsg("========rate_geo_xid========" + header.rate_geo_xid);
  header.local_charge_rate_id = header.rate_geo_gid;
  if (_isNullOrEmpty(header.equipment_group_gid) || _isNullOrEmpty(header.equipment_group_xid)) {
    throw '箱型不能为空'
  }else if (header.equipment_group_gid == 'TRINA.LCL' || header.equipment_group_gid == 'TRINA.LCL') {
    throw '空运或拼柜LCL不能录入local charge费率'
  }
  // 2、循环明细判断费用项唯一，且更新至头表上
  // 头表价格字段先清0
  header.customs_charges = null;
  header.thc = null;
  header.booking_fees = null;
  header.doc_fees = null;
  header.seal_fees = null;
  header.vgm = null;
  header.manifest_fees = null;
  header.security_fees = null;
  var check_rate_item = common.hashMap();
  for (var i = 0; i < lines.length; i++) {
    lines[i].local_charge_rate_id = header.rate_geo_gid;
    var rate_item = lines[i].rate_item;
    // 2.1、非空校验
    if (_isNullOrEmpty(rate_item)) {
      throw '费用明细的费用类型不能为空';
    }
    if (_isNullOrEmpty(lines[i].price) || lines[i].price == 0) {
      throw '费用明细的价格不能为空或为0';
    }
    var price = lines[i].price;
    if (_isNullOrEmpty(lines[i].currency)) {
      throw '费用明细的币种不能为空';
    }
    // 2.2、费用类型唯一性校验
    if (!check_rate_item.get(rate_item)) {
      check_rate_item.put(rate_item,1);
    }else {
      throw '请勿重复录入费用项['+ rate_item +']'
    }

    if (rate_item == '报关费') {
      header.customs_charges = price;
      lines[i].is_rate_bs= '1';
    }else if (rate_item == 'THC') {
      header.thc = price;
      lines[i].is_rate_bs= '0';
    }else if (rate_item == '订舱费') {
      header.booking_fees = price;
      lines[i].is_rate_bs= '0';
    }else if (rate_item == '文件费') {
      header.doc_fees = price;
      lines[i].is_rate_bs= '1';
    }else if (rate_item == '封志') {
      header.seal_fees = price;
      lines[i].is_rate_bs= '0';
    }else if (rate_item == 'VGM') {
      header.vgm = price;
      lines[i].is_rate_bs= '0';
    }else if (rate_item == '舱单费') {
      header.manifest_fees = price;
      lines[i].is_rate_bs= '1';
    }else if (rate_item == '安保费') {
      header.security_fees = price;
      lines[i].is_rate_bs= '0';
    }else {
      throw '支架localCharge费率不能录入['+ rate_item +']';
    }
  }
  logmsg("========local_charge_rateQuery_before============end=========")
}

// 支架国际拖车费率queryInsert/Update事件
eventHandlers.oversea_inland_rateQuery_before = function ($, event) {
  logmsg("========oversea_inland_rateQuery_before============start=========")
  var data = event.data.data;
  var header=data.header
  var lines=data.line.rows
  logmsg("========header========" + header);
  logmsg("========lines========" + lines);

  if (lines.length <= 0) {
    throw '请录入明细数据'
  }

  // 0、校验
  // 0.1、判断生失效时间大小
  if (_isNullOrEmpty(header.effective_date)) {
    throw '生效日期不能为空'
  }
  if (_isNullOrEmpty(header.expiration_date)) {
    throw '失效日期不能为空'
  }
  if (new Date(header.effective_date).getTime() >= new Date(header.expiration_date).getTime()) {
    throw '生效时间不能大于等于失效日期'
  }

  // 1、判断有无主键，无则新增有则继续
  if(_isNullOrEmpty(header.rate_geo_gid)){
    if (_isNullOrEmpty(header.servprov_gid) || _isNullOrEmpty(header.servprov_xid)) {
      var rateGeoXidIndexList=$.queryService.select("oversea_inland_rateQuery").llike("rate_geo_xid", "overseaInland-").orderBy("rate_geo_gid", "DESC").findAll("rate_geo_gid");
      if (rateGeoXidIndexList.length > 0) {
        logmsg("========rate_geo_xid========" + header.rate_geo_xid);
        var rateGeoXidIndexData = rateGeoXidIndexList[0].rate_geo_gid.toString().split('-');
        var rateGeoXidIndex = parseInt(rateGeoXidIndexData[rateGeoXidIndexData.length-1]) + 1;
        header.rate_geo_xid = 'overseaInland-' + common.PrefixInteger(rateGeoXidIndex,6);
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }else {
        header.rate_geo_xid = 'overseaInland-000001';
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }
    }else {
      var rateGeoXidIndexList=$.queryService.select("oversea_inland_rateQuery").eq("servprov_gid",header.servprov_gid).orderBy("rate_geo_gid", "DESC").findAll("rate_geo_gid");
      if (rateGeoXidIndexList.length > 0) {
        logmsg("========rate_geo_xid========" + header.rate_geo_xid);
        var rateGeoXidIndexData = rateGeoXidIndexList[0].rate_geo_gid.toString().split('-');
        var rateGeoXidIndex = parseInt(rateGeoXidIndexData[rateGeoXidIndexData.length-1]) + 1;
        header.rate_geo_xid = header.servprov_xid + '-' + common.PrefixInteger(rateGeoXidIndex,6);
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }else {
        header.rate_geo_xid = header.servprov_xid + '-000001';
        header.rate_geo_gid = 'TRINA.' + header.rate_geo_xid;
      }
    }
  }
  logmsg("========rate_geo_gid========" + header.rate_geo_gid);
  logmsg("========rate_geo_xid========" + header.rate_geo_xid);
  // 2、循环明细判断费用项唯一，且更新至头表上
  // 头表价格字段先清0
  header.put('20gp', null);
  header.put('20hz', null);
  header.put('20re', null);
  header.put('20rf', null);
  header.put('40gp', null);
  header.put('40hc', null);
  header.put('40hr', null);
  header.put('40hz', null);
  header.put('40pc', null);
  header.put('40re', null);
  header.put('40rf', null);
  header.put('45gp', null);
  header.put('45hc', null);
  header.put('53rf', null);
  header.lcl = null;
  header.air = null;
  header.large = null;
  var check_equipment_group = common.hashMap();
  for (var i = 0; i < lines.length; i++) {
    lines[i].trailer_rate_id = header.rate_geo_gid;
    lines[i].rate_item = '内陆运费';
    var equipment_group_gid = lines[i].equipment_group_gid;
    var equipment_group_xid = lines[i].equipment_group_xid;
    // 2.1、非空校验
    if (_isNullOrEmpty(equipment_group_gid)) {
      throw '费用明细的箱型不能为空';
    }
    if (_isNullOrEmpty(lines[i].price) || lines[i].price == 0) {
      throw '费用明细的价格不能为空或为0';
    }
    var price = lines[i].price;
    if (_isNullOrEmpty(lines[i].currency)) {
      throw '费用明细的币种不能为空';
    }
    // 2.2、费用类型唯一性校验
    if (!check_equipment_group.get(equipment_group_gid)) {
      check_equipment_group.put(equipment_group_gid,1);
    }else {
      throw '请勿重复录入车型['+ equipment_group_xid +']的单车运费'
    }
    if (equipment_group_xid == '20GP') {
      header.put('20gp', price);
    }else if (equipment_group_xid == '20HZ') {
      header.put('20hz', price);
    }else if (equipment_group_xid == '20RE') {
      header.put('20re', price);
    }else if (equipment_group_xid == '20RF') {
      header.put('20rf', price);
    }else if (equipment_group_xid == '40GP') {
      header.put('40gp', price);
    }else if (equipment_group_xid == '40HC') {
      header.put('40hc', price);
    }else if (equipment_group_xid == '40HR') {
      header.put('40hr', price);
    }else if (equipment_group_xid == '40HZ') {
      header.put('40hz', price);
    }else if (equipment_group_xid == '40PC') {
      header.put('40pc', price);
    }else if (equipment_group_xid == '40RE') {
      header.put('40re', price);
    }else if (equipment_group_xid == '40RF') {
      header.put('40rf', price);
    }else if (equipment_group_xid == '45GP') {
      header.put('45gp', price);
    }else if (equipment_group_xid == '45HC') {
      header.put('45hc', price);
    }else if (equipment_group_xid == '53RF') {
      header.put('53rf', price);
    }else if (equipment_group_xid == 'LCL') {
      header.lcl = price;
    }else if (equipment_group_xid == 'AIR') {
      header.air = price;
    }else if (equipment_group_xid == '框架箱') {
      header.large = price;
    }else {
      throw '请选择正确的箱型'
    }
  }
  logmsg("========oversea_inland_rateQuery_before============end=========")
}


// 支架海运费率query删除前事件
eventHandlers.ocean_rateQuery_delete_before = function ($, event) {
  logmsg("========ocean_rateQuery_delete_before============start=========")
  var data = event.data.data;
  var header=data.header
  logmsg("========header========" + header);

  var rate_geo_gid = header.rate_geo_gid;
  var checkTmsOr = $.queryService.select("tms_order_release").eq("ocean_rate_id",rate_geo_gid).findAll("order_release_gid","order_release_xid");
  if (checkTmsOr.length > 0) {
    var tmsOrXidList = common.arrayList();
    for (var i = 0; i < checkTmsOr.length; i++) {
      if (i == 11) {
        break;
      }
      tmsOrXidList.add(checkTmsOr[i].order_release_xid)
    }
    throw '费率['+ header.rate_geo_xid +']已被订单'+ tmsOrXidList + '使用，无法删除，请先删除对应订单';
  }
  logmsg("========ocean_rateQuery_delete_before=============end==========")
}

// 支架国内陆运费率query删除前事件
eventHandlers.inland_transport_rateQuery_delete_before = function ($, event) {
  logmsg("========inland_transport_rateQuery_before============start=========")
  var data = event.data.data;
  var header=data.header
  logmsg("========header========" + header);

  var rate_geo_gid = header.rate_geo_gid;
  var checkTmsOr = $.queryService.select("tms_order_release").eq("land_rate_id",rate_geo_gid).findAll("order_release_gid","order_release_xid");
  if (checkTmsOr.length > 0) {
    var tmsOrXidList = common.arrayList();
    for (var i = 0; i < checkTmsOr.length; i++) {
      if (i == 11) {
        break;
      }
      tmsOrXidList.add(checkTmsOr[i].order_release_xid)
    }
    throw '费率['+ header.rate_geo_xid +']已被订单'+ tmsOrXidList + '使用，无法删除，请先删除对应订单';
  }
  logmsg("========inland_transport_rateQuery_before=============end==========")
}

// 国际localCharge费率query删除前事件
eventHandlers.local_charge_rateQuery_delete_before = function ($, event) {
  logmsg("========local_charge_rateQuery_before============start=========")
  var data = event.data.data;
  var header=data.header
  logmsg("========header========" + header);

  var rate_geo_gid = header.rate_geo_gid;
  var checkTmsOr = $.queryService.select("tms_order_release").eq("local_charge_rate_id",rate_geo_gid).findAll("order_release_gid","order_release_xid");
  if (checkTmsOr.length > 0) {
    var tmsOrXidList = common.arrayList();
    for (var i = 0; i < checkTmsOr.length; i++) {
      if (i == 11) {
        break;
      }
      tmsOrXidList.add(checkTmsOr[i].order_release_xid)
    }
    throw '费率['+ header.rate_geo_xid +']已被订单'+ tmsOrXidList + '使用，无法删除，请先删除对应订单';
  }
  logmsg("========local_charge_rateQuery_before=============end==========")
}

// 支架国际拖车费率query删除前事件
eventHandlers.oversea_inland_rateQuery_delete_before = function ($, event) {
  logmsg("========oversea_inland_rateQuery_before============start=========")
  var data = event.data.data;
  var header=data.header
  logmsg("========header========" + header);

  var rate_geo_gid = header.rate_geo_gid;
  var checkTmsOr = $.queryService.select("tms_order_release").eq("trailer_rate_id",rate_geo_gid).findAll("order_release_gid","order_release_xid");
  if (checkTmsOr.length > 0) {
    var tmsOrXidList = common.arrayList();
    for (var i = 0; i < checkTmsOr.length; i++) {
      if (i == 11) {
        break;
      }
      tmsOrXidList.add(checkTmsOr[i].order_release_xid)
    }
    throw '费率['+ header.rate_geo_xid +']已被订单'+ tmsOrXidList + '使用，无法删除，请先删除对应订单';
  }
  logmsg("========oversea_inland_rateQuery_before=============end==========")
}
