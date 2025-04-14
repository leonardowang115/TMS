function logmsg(msg) {
    common.getLogger("**********cmbuShippingAdviceHandle.js**********").info(msg);
}

//获取四期CMBU发货通知头
tasks.getCmbuShippingAdvice4Datas = function($, taskContext, args){
  logmsg("===============getCmbuShippingAdvice4Datas==============start===========")

  var selectSql = "select sp.*, (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) as port_name from tri_shipping_advice@otmoldprod sp left join location@otmoldprod portLoc on portLoc.location_xid = sp.DESTINATION_PORT";
  logmsg("=========selectSql=========" + selectSql)
  var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
  logmsg("=========selectDatas.length=========" + selectDatas.length)

  var selectGroupSourceAndDestLocSql = "select * from (select (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) as loc_xid from tri_shipping_advice@otmoldprod sp left join location@otmoldprod portLoc on portLoc.location_xid = sp.DESTINATION_PORT group by (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var checkLocDataMap = common.hashMap()
  //地址数据处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  var tmScpShippingAdviceInsertList = common.arrayList();
  var errorList = common.arrayList();
  for (var i = 0; i < selectDatas.length; i++) {
    var tmScpShippingAdviceInsertMap = common.hashMap();
    //港口数据检查
    if (!common.isNullOrEmpty(selectDatas[i].port_name)) {
      if (!checkLocDataMap.get(selectDatas[i].port_name) || checkLocDataMap.get(selectDatas[i].port_name) == 'noMdLocData') {
        selectDatas[i].put("error_msg", "港口无数据：["+ selectDatas[i].port_name +"]");
        errorList.add(selectDatas[i]);
        continue;
      }else {
        tmScpShippingAdviceInsertMap.put("destination_port_id", checkLocDataMap.get(selectDatas[i].port_name).md_location_id);
        tmScpShippingAdviceInsertMap.put("destination_port", checkLocDataMap.get(selectDatas[i].port_name).md_location_name);
      }
    }

    //数据构造
    tmScpShippingAdviceInsertMap.put("shipping_advice_refer_id",selectDatas[i].shipping_advice_xid);//发货通知行号
    tmScpShippingAdviceInsertMap.put("status",selectDatas[i].status);//状态
    tmScpShippingAdviceInsertMap.put("order_type",selectDatas[i].order_type.replace("海外","国际"));//订单类型
    tmScpShippingAdviceInsertMap.put("sales_area",selectDatas[i].sales_area);//销售区域
    if (!common.isNullOrEmpty(selectDatas[i].sales_area) && selectDatas[i].sales_area.indexOf("RMA")>=0) {
      tmScpShippingAdviceInsertMap.put("business_type", "RMA业务");//业务类型
    }else {
      tmScpShippingAdviceInsertMap.put("business_type", "销售业务");//业务类型
    }
    tmScpShippingAdviceInsertMap.put("power",selectDatas[i].power);//总功率
    tmScpShippingAdviceInsertMap.put("qty",selectDatas[i].qty);//总片数
    tmScpShippingAdviceInsertMap.put("data_source",selectDatas[i].data_source);//数据来源
    tmScpShippingAdviceInsertMap.put("is_old_system", '1');//
    tmScpShippingAdviceInsertMap.put("rr_quarter",selectDatas[i].rr_quarter);//销售确认季度
    tmScpShippingAdviceInsertMap.put("channel",selectDatas[i].channel);//销售类型
    tmScpShippingAdviceInsertMap.put("create_date",selectDatas[i].create_date);//创建日期
    tmScpShippingAdviceInsertMap.put("region",selectDatas[i].region);//实际发货区域
    tmScpShippingAdviceInsertMap.put("salesman_responsible_area",selectDatas[i].salesman_responsible_area);//销售负责区域
    tmScpShippingAdviceInsertMap.put("customer",selectDatas[i].customer);//客户名称
    tmScpShippingAdviceInsertMap.put("pi_number",selectDatas[i].pi_number);//合同PI
    tmScpShippingAdviceInsertMap.put("plan_arrange_date",selectDatas[i].plan_arrange_date);//计划放货日期
    tmScpShippingAdviceInsertMap.put("saler",selectDatas[i].saler);//销售
    tmScpShippingAdviceInsertMap.put("transport_mode",selectDatas[i].transport_mode);//运输方式
    tmScpShippingAdviceInsertMap.put("arrange_date",selectDatas[i].arrange_date);//放货日期
    tmScpShippingAdviceInsertMap.put("so_no",selectDatas[i].so_no);//So
    tmScpShippingAdviceInsertMap.put("module_type",selectDatas[i].module_type);//货物类型
    tmScpShippingAdviceInsertMap.put("total_mw",selectDatas[i].total_mw);//兆瓦MW
    tmScpShippingAdviceInsertMap.put("released_qty",selectDatas[i].released_qty);//已发放数量
    tmScpShippingAdviceInsertMap.put("unreleased_qty",selectDatas[i].unreleased_qty);//未发放数量
    tmScpShippingAdviceInsertMap.put("inco_term",selectDatas[i].inco_term_gid);//贸易条款
    tmScpShippingAdviceInsertMap.put("customer_inco_term",selectDatas[i].customer_inco_term_gid);//客户贸易条款
    tmScpShippingAdviceInsertMap.put("consignee_name",selectDatas[i].consignee_name);//签收人(收货人)
    tmScpShippingAdviceInsertMap.put("contact",selectDatas[i].contact);//联系方式
    tmScpShippingAdviceInsertMap.put("max_model",selectDatas[i].max_model);//最大车型
    tmScpShippingAdviceInsertMap.put("is_mixed",selectDatas[i].is_mixed);//能否混装
    tmScpShippingAdviceInsertMap.put("ctr",selectDatas[i].ctr);//CTR(预估集装箱箱量)
    tmScpShippingAdviceInsertMap.put("pallets",selectDatas[i].pallets);//托盘数
    tmScpShippingAdviceInsertMap.put("released_pallets",selectDatas[i].released_pallets);//已发放托数
    tmScpShippingAdviceInsertMap.put("unreleased_pallets",selectDatas[i].unreleased_pallets);//未发放托数
    tmScpShippingAdviceInsertMap.put("remark",selectDatas[i].remark);//备注
    tmScpShippingAdviceInsertMap.put("insert_date4",selectDatas[i].insert_date);//创建日期
    tmScpShippingAdviceInsertMap.put("update_date4",selectDatas[i].update_date);//更新日期
    tmScpShippingAdviceInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
    tmScpShippingAdviceInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
    // tmScpShippingAdviceInsertMap.put("domain_name",selectDatas[i].domain_name);//域名
    tmScpShippingAdviceInsertMap.put("execute_bu","CMBU");//BU
    tmScpShippingAdviceInsertMap.put("is_lot_post",selectDatas[i].is_lot_post);//lot是否后置
    tmScpShippingAdviceInsertMap.put("log_work_group",selectDatas[i].log_work_group);//物流工作组
    tmScpShippingAdviceInsertMap.put("is_shut",selectDatas[i].is_shut);//是否关闭
    tmScpShippingAdviceInsertMap.put("shipping_advice_no",selectDatas[i].shipping_advice_id);//发货通知单号
    tmScpShippingAdviceInsertMap.put("is_changed",selectDatas[i].is_changed);//是否被内部SO接口更新明细
    tmScpShippingAdviceInsertMap.put("free_qty",selectDatas[i].free_qty);//免费片数
    tmScpShippingAdviceInsertMap.put("driver_name",selectDatas[i].driver);//Driver Name
    tmScpShippingAdviceInsertMap.put("driver_tel",selectDatas[i].driver_tel);//Driver Phone
    tmScpShippingAdviceInsertMap.put("truck_no",selectDatas[i].truck_no);//Plate No.
    tmScpShippingAdviceInsertMap.put("is_send_email",selectDatas[i].is_send_email);//是否发送自提邮件
    tmScpShippingAdviceInsertMap.put("is_scp_update",selectDatas[i].is_scp_update);//是否scp接口更新
    tmScpShippingAdviceInsertMap.put("terminal_customer",selectDatas[i].terminal_customer);//终端客户
    tmScpShippingAdviceInsertMap.put("scp_change_status",selectDatas[i].scp_change_status);//改单状态
    tmScpShippingAdviceInsertMap.put("zt_status",selectDatas[i].zt_status);//自提状态
    tmScpShippingAdviceInsertMap.put("release_batch",selectDatas[i].release_batch);//发货批次
    tmScpShippingAdviceInsertList.add(tmScpShippingAdviceInsertMap);
  }

  logmsg("===========错误未同步数据============" + errorList);
  logmsg("===========errorList.length============" + errorList.length);
  $.queryService.batchInsert("tm_scp_shipping_advice", tmScpShippingAdviceInsertList);
  logmsg("===============getCmbuShippingAdvice4Datas===============end============")
}

//获取四期CMBU发货通知明细
tasks.getCmbuShippingAdviceLine4Datas = function($, taskContext, args){
  logmsg("===============getCmbuShippingAdviceLine4Datas==============start===========")

  var selectGroupSourceAndDestLocSql = "select * from (select (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) as loc_xid from tri_shipping_advice_line@otmoldprod sp left join location@otmoldprod portLoc on portLoc.location_xid = sp.DESTINATION_PORT group by (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_shipping_advice_line@otmoldprod sp left join location@otmoldprod loc on loc.location_gid = sp.DEST_LOCATION_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_shipping_advice_line@otmoldprod sp left join location@otmoldprod loc on loc.location_gid = sp.RESERVOIR_AREA_GID group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) UNION select (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end) as loc_xid from tri_shipping_advice_line@otmoldprod sp left join location@otmoldprod loc on loc.location_xid = sp.WAREHOUSE_NAME group by (case when loc.attribute5 = '交通港' then loc.location_name else loc.location_xid end)) order by loc_xid desc";
  logmsg("=========selectGroupSourceAndDestLocSql=========" + selectGroupSourceAndDestLocSql)
  var selectGroupSourceAndDestLocDatas = $.queryService.jdbcTemplate.queryForList(selectGroupSourceAndDestLocSql);

  var checkLocDataMap = common.hashMap()
  //地址数据处理
  var locNameList = common.arrayList();
  for (var i = 0; i < selectGroupSourceAndDestLocDatas.length; i++) {
    locNameList.add(selectGroupSourceAndDestLocDatas[i].loc_xid);
  }
  checkLocDataMap = common.getMdLocationDataFrom4Sys($, locNameList);

  //预获取物料基础数据
  var productDataSql = "select * from tri_md_product";
  logmsg("=========productDataSql=========" + productDataSql)
  var productDataList = $.queryService.jdbcTemplate.queryForList(productDataSql);
  // var productDataList = $.queryService.select("md_product").findAll();
  var productDataMap = common.hashMap();
  for (var i = 0; i < productDataList.length; i++) {
    productDataMap.put(productDataList[i].code, productDataList[i]);
  }

  var flag = true;
  var countt = 0;
  while (flag) {
    var selectSql = "select * from (select a.*, rownum rn from (select spl.*, (case when portLoc.attribute5 = '交通港' then portLoc.location_name else portLoc.location_xid end) as port_name, (case when destLoc.attribute5 = '交通港' then destLoc.location_name else destLoc.location_xid end) as dest_name, (case when reareaLoc.attribute5 = '交通港' then reareaLoc.location_name else reareaLoc.location_xid end) as rearea_name, (case when whLoc.attribute5 = '交通港' then whLoc.location_name else whLoc.location_xid end) as wh_name from tri_shipping_advice_line@otmoldprod spl left join location@otmoldprod portLoc on portLoc.location_xid = spl.DESTINATION_PORT left join location@otmoldprod destLoc on destLoc.location_gid = spl.DEST_LOCATION_GID left join location@otmoldprod reareaLoc on reareaLoc.location_gid = spl.RESERVOIR_AREA_GID left join location@otmoldprod whLoc on whLoc.location_xid = spl.WAREHOUSE_NAME) a "
    +"where rownum <= "+ (countt+1)*50000 +")"
    +"where rn > "+ countt*50000
    logmsg("=========selectSql=========" + selectSql)
    var selectDatas = $.queryService.jdbcTemplate.queryForList(selectSql);
    logmsg("=========selectDatas.length=========" + selectDatas.length)

    //预处理发货通知头信息
    var spHeadSet = new java.util.HashSet();
    var spHeadList = common.arrayList();
    var newSpData = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      spHeadSet.add(selectDatas[i].shipping_advice_gid.replace("TRINA.",""))
    }
    var spHeadCount = 0;
    logmsg("===========spHeadSet.size()==========" + spHeadSet.size());
    spHeadSet.forEach(function(setr){
      spHeadCount++;
      if (spHeadList.length <= 1999) {
        spHeadList.add(setr)
      }else {
        var newSpData1 = $.queryService.select("tm_scp_shipping_advice").in("shipping_advice_refer_id", spHeadList).findAll("shipping_advice_refer_id","id");
        newSpData.addAll(newSpData1);
        newSpData1.clear()
        spHeadList.clear()
        spHeadList.add(setr)
      }

      if (spHeadCount == spHeadSet.size()) {
        var newSpData1 = $.queryService.select("tm_scp_shipping_advice").in("shipping_advice_refer_id", spHeadList).findAll("shipping_advice_refer_id","id");
        newSpData.addAll(newSpData1);
        newSpData1.clear()
        spHeadList.clear()
      }
    })
    var newSpDataMap = common.hashMap();
    for (var i = 0; i < newSpData.length; i++) {
      newSpDataMap.put(newSpData[i].shipping_advice_refer_id, newSpData[i])
    }


    var tmScpShippingAdviceLineInsertList = common.arrayList();
    var errorList = common.arrayList();
    for (var i = 0; i < selectDatas.length; i++) {
      var tmScpShippingAdviceLineInsertMap = common.hashMap();

      //物料基础数据校验
      if (!common.isNullOrEmpty(selectDatas[i].type)) {
        if (!productDataMap.get(selectDatas[i].type)) {
          // selectDatas[i].put("error_msg", "物料无数据：["+ selectDatas[i].type +"]");
          // errorList.add(selectDatas[i]);
          // continue;
          tmScpShippingAdviceLineInsertMap.put("product_name", selectDatas[i].type);
          tmScpShippingAdviceLineInsertMap.put("product_code", selectDatas[i].type);
        }else {
          tmScpShippingAdviceLineInsertMap.put("product_id", productDataMap.get(selectDatas[i].type).get("id"));
          tmScpShippingAdviceLineInsertMap.put("product_name", productDataMap.get(selectDatas[i].type).get("name"));
          tmScpShippingAdviceLineInsertMap.put("product_code", productDataMap.get(selectDatas[i].type).get("code"));
          tmScpShippingAdviceLineInsertMap.put("product_type", productDataMap.get(selectDatas[i].type).get("category1"));
        }
      }

      //港口数据处理
      if (!common.isNullOrEmpty(selectDatas[i].port_name)) {
        if (!checkLocDataMap.get(selectDatas[i].port_name) || checkLocDataMap.get(selectDatas[i].port_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "港口无数据：["+ selectDatas[i].port_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmScpShippingAdviceLineInsertMap.put("port_of_dest_location_id", checkLocDataMap.get(selectDatas[i].port_name).md_location_id);
          tmScpShippingAdviceLineInsertMap.put("port_of_dest_location_name", checkLocDataMap.get(selectDatas[i].port_name).md_location_name);
        }
      }

      //库区数据处理
      if (!common.isNullOrEmpty(selectDatas[i].rearea_name)) {
        if (!checkLocDataMap.get(selectDatas[i].rearea_name) || checkLocDataMap.get(selectDatas[i].rearea_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "库区无数据：["+ selectDatas[i].rearea_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmScpShippingAdviceLineInsertMap.put("reservoir_area_id", checkLocDataMap.get(selectDatas[i].rearea_name).md_location_id);
          tmScpShippingAdviceLineInsertMap.put("reservoir_area", checkLocDataMap.get(selectDatas[i].rearea_name).md_location_name);
          tmScpShippingAdviceLineInsertMap.put("reservoir_area_code", checkLocDataMap.get(selectDatas[i].rearea_name).md_location_code);
        }
      }

      //仓库数据处理
      if (!common.isNullOrEmpty(selectDatas[i].wh_name)) {
        if (!checkLocDataMap.get(selectDatas[i].wh_name) || checkLocDataMap.get(selectDatas[i].wh_name) == 'noMdLocData') {
          selectDatas[i].put("error_msg", "仓库无数据：["+ selectDatas[i].wh_name +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          tmScpShippingAdviceLineInsertMap.put("warehouse_id", checkLocDataMap.get(selectDatas[i].wh_name).md_location_id);
          tmScpShippingAdviceLineInsertMap.put("warehouse_name", checkLocDataMap.get(selectDatas[i].wh_name).md_location_name);
          tmScpShippingAdviceLineInsertMap.put("warehouse_refer_code", checkLocDataMap.get(selectDatas[i].wh_name).md_location_code);
        }
      }

      //发货通知头数据处理
      if (!common.isNullOrEmpty(selectDatas[i].shipping_advice_gid)) {
        if (!newSpDataMap.get(selectDatas[i].shipping_advice_gid.replace("TRINA.",""))) {
          selectDatas[i].put("error_msg", "表头无数据：["+ selectDatas[i].shipping_advice_gid +"]");
          errorList.add(selectDatas[i]);
          continue;
        }else {
          var spHead = newSpDataMap.get(selectDatas[i].shipping_advice_gid.replace("TRINA.",""));
          tmScpShippingAdviceLineInsertMap.put("shipping_advice_id", spHead.id);
          tmScpShippingAdviceLineInsertMap.put("shipping_advice_line_no", spHead.shipping_advice_refer_id);//明细号先直接赋值表头行号
          tmScpShippingAdviceLineInsertMap.put("shipping_advice_refer_id", spHead.shipping_advice_refer_id);
          tmScpShippingAdviceLineInsertMap.put("shipping_advice_no", spHead.shipping_advice_no);
        }
      }else {
        selectDatas[i].put("error_msg", "无发货通知GID明细数据：["+ selectDatas[i].shipping_advice_gid +"]");
        errorList.add(selectDatas[i]);
        continue;
      }


      //检查明细行号
      if (selectDatas[i].shipping_advice_line_xid.indexOf("LX") == 0) {
        // logmsg("===========selectDatas[i].shipping_advice_line_xid============" + selectDatas[i].shipping_advice_line_xid);
        tmScpShippingAdviceLineInsertMap.put("shipping_advice_line_xid", selectDatas[i].shipping_advice_line_xid);
      }else {
        tmScpShippingAdviceLineInsertMap.put("shipping_advice_line_no", selectDatas[i].shipping_advice_line_xid);
      }

      //处理其他字段

      tmScpShippingAdviceLineInsertMap.put("ori_receiving_warehouse",selectDatas[i].ori_receiving_warehouse);
      tmScpShippingAdviceLineInsertMap.put("out_so",selectDatas[i].out_so);
      tmScpShippingAdviceLineInsertMap.put("out_so_line_no",selectDatas[i].out_so_line_no);
      tmScpShippingAdviceLineInsertMap.put("so",selectDatas[i].so);
      tmScpShippingAdviceLineInsertMap.put("so_line_no",selectDatas[i].so_line_no);
      tmScpShippingAdviceLineInsertMap.put("sales_path",selectDatas[i].sales_path);
      tmScpShippingAdviceLineInsertMap.put("dest_location_province",selectDatas[i].receiving_province);
      tmScpShippingAdviceLineInsertMap.put("dest_location_city",selectDatas[i].receiving_city);
      tmScpShippingAdviceLineInsertMap.put("dest_location_detail",selectDatas[i].destination);
      tmScpShippingAdviceLineInsertMap.put("dest_contact_name",selectDatas[i].sign);
      tmScpShippingAdviceLineInsertMap.put("dest_contact_tel",selectDatas[i].tel);
      tmScpShippingAdviceLineInsertMap.put("inco_term",selectDatas[i].inco_term_gid);
      tmScpShippingAdviceLineInsertMap.put("customer_inco_term",selectDatas[i].customer_inco_term_gid);
      tmScpShippingAdviceLineInsertMap.put("acid",selectDatas[i].acid);
      tmScpShippingAdviceLineInsertMap.put("fob",selectDatas[i].fob);
      tmScpShippingAdviceLineInsertMap.put("required_delivery_date",selectDatas[i].required_delivery_date);
      tmScpShippingAdviceLineInsertMap.put("max_model",selectDatas[i].max_model);
      tmScpShippingAdviceLineInsertMap.put("arrival_quantity",selectDatas[i].arrival_quantity);
      tmScpShippingAdviceLineInsertMap.put("is_mixed",selectDatas[i].is_mixed);
      tmScpShippingAdviceLineInsertMap.put("ac_set",selectDatas[i].ac_set);
      tmScpShippingAdviceLineInsertMap.put("execute_bu","CMBU");
      tmScpShippingAdviceLineInsertMap.put("bonded_status",selectDatas[i].bonded_status);
      tmScpShippingAdviceLineInsertMap.put("gpi_no",selectDatas[i].gpi_no);
      tmScpShippingAdviceLineInsertMap.put("ctr",selectDatas[i].ctr);
      tmScpShippingAdviceLineInsertMap.put("power",selectDatas[i].power);
      tmScpShippingAdviceLineInsertMap.put("qty",selectDatas[i].qty);
      tmScpShippingAdviceLineInsertMap.put("actual_source_location",selectDatas[i].actual_source_location);
      tmScpShippingAdviceLineInsertMap.put("busbar",selectDatas[i].busbar);
      tmScpShippingAdviceLineInsertMap.put("color",selectDatas[i].color);
      tmScpShippingAdviceLineInsertMap.put("current_grading",selectDatas[i].current_grading);
      tmScpShippingAdviceLineInsertMap.put("terminal",selectDatas[i].terminal);
      tmScpShippingAdviceLineInsertMap.put("pcs_source",selectDatas[i].pcs_source);
      tmScpShippingAdviceLineInsertMap.put("remark",selectDatas[i].remark);
      tmScpShippingAdviceLineInsertMap.put("inbound_pi",selectDatas[i].inbound_pi);
      tmScpShippingAdviceLineInsertMap.put("qty_per_pallet",selectDatas[i].qty_per_pallet);
      tmScpShippingAdviceLineInsertMap.put("pallets",selectDatas[i].pallets);
      tmScpShippingAdviceLineInsertMap.put("package",selectDatas[i].package);
      tmScpShippingAdviceLineInsertMap.put("lot_no",selectDatas[i].lot_no);
      tmScpShippingAdviceLineInsertMap.put("released_qty",selectDatas[i].released_qty);
      tmScpShippingAdviceLineInsertMap.put("unreleased_qty",selectDatas[i].unreleased_qty);
      tmScpShippingAdviceLineInsertMap.put("customer_pi_number",selectDatas[i].customer_pi_number);
      tmScpShippingAdviceLineInsertMap.put("region",selectDatas[i].region);
      tmScpShippingAdviceLineInsertMap.put("total_w",selectDatas[i].total_w);
      tmScpShippingAdviceLineInsertMap.put("insert_date4",selectDatas[i].insert_date);
      tmScpShippingAdviceLineInsertMap.put("update_date4",selectDatas[i].update_date);
      // tmScpShippingAdviceLineInsertMap.put("insert_user",selectDatas[i].insert_user);
      // tmScpShippingAdviceLineInsertMap.put("update_user",selectDatas[i].update_user);
      tmScpShippingAdviceLineInsertMap.put("insert_user4",selectDatas[i].insert_user.replace("TRINA","DEFAULT"));//创建用户
      tmScpShippingAdviceLineInsertMap.put("update_user4",(!common.isNullOrEmpty(selectDatas[i].update_user) ? selectDatas[i].update_user.replace("TRINA","DEFAULT") : null));//更新用户
      tmScpShippingAdviceLineInsertMap.put("single_left_piece",selectDatas[i].single_left_piece);
      tmScpShippingAdviceLineInsertMap.put("single_left_piece_re",selectDatas[i].single_left_piece_re);
      tmScpShippingAdviceLineInsertMap.put("released_pallets",selectDatas[i].released_pallets);
      tmScpShippingAdviceLineInsertMap.put("unreleased_pallets",selectDatas[i].unreleased_pallets);
      tmScpShippingAdviceLineInsertMap.put("free_qty",selectDatas[i].free_qty);
      tmScpShippingAdviceLineInsertMap.put("total_qty",selectDatas[i].total_qty);
      tmScpShippingAdviceLineInsertMap.put("is_orig",selectDatas[i].is_orig);
      tmScpShippingAdviceLineInsertMap.put("cell_supplier",selectDatas[i].cell_supplier);
      tmScpShippingAdviceLineInsertMap.put("scp_deleted",selectDatas[i].scp_deleted);
      tmScpShippingAdviceLineInsertMap.put("is_scp_update",selectDatas[i].is_scp_update);
      tmScpShippingAdviceLineInsertMap.put("supplier_name",selectDatas[i].supplier);
      tmScpShippingAdviceLineInsertMap.put("sizes",selectDatas[i].sizes);
      tmScpShippingAdviceLineInsertMap.put("weight",selectDatas[i].weight);
      tmScpShippingAdviceLineInsertMap.put("release_batch",selectDatas[i].release_batch);
      tmScpShippingAdviceLineInsertList.add(tmScpShippingAdviceLineInsertMap);
    }

    logmsg("===========错误未同步数据============" + errorList);
    logmsg("===========errorList.length============" + errorList.length);
    $.queryService.batchInsert("tm_scp_shipping_advice_line", tmScpShippingAdviceLineInsertList);

    countt++;
    if (selectDatas.length < 50000) {
      flag = false;
    }
  }
  logmsg("===============getCmbuShippingAdviceLine4Datas===============end============")
}
