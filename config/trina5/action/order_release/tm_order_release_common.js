function logmsg(msg) {
    common.getLogger("**********tm_order_release_common.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Thread = Java.type("java.lang.Thread");
// 判断一个对象是否为 null（如果是字符串的话，还判断其是否为空白字符串）
var _isNullOrEmpty = function(obj) {
    if (typeof(obj) == "undefined") {
        return true
    }
    else if (obj == null) {
        return true
    }
    else {
        if (obj instanceof String && obj.trim().length() == 0) {
            return true
        }
        else {
            return false
        }
    }
}


//运输订单-订单确认
actions.tm_support_or_confirm = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var update_list = common.arrayList();
    var success_list = common.arrayList(); //校验通过
    var error1_list = common.arrayList(); //订单已确认
    var error2_list = common.arrayList(); //订单已调度
    var check_map = common.hashMap();
    var error_message = '';
    var clearing_company_code_list=$.queryService.select("md_clearing_company_query").findAll("code");

    //250928 gaoyang 增加CMBU料件业务相关校验
    var execute_bu_check = rows[0].execute_bu
    var liaojianBaseDataAcSetMap = common.hashMap();
    var liaojianBaseDataCostCenterMap = common.hashMap();
    var liaojianDestNameSet = new java.util.HashSet();
    if (execute_bu_check=='CMBU') {
      var liaojianBaseData1 = $.queryService.select("md_base_data").eq("query_type","DEST_LOC_TO_CLEARING_COMPANY_INTERNAL").isNull("is_active").eq("execute_bu","CMBU").findAll();
      var liaojianBaseData2 = $.queryService.select("md_base_data").eq("query_type","CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER").isNull("is_active").eq("execute_bu","CMBU").findAll();
      for (var mbdi = 0; mbdi < liaojianBaseData1.length; mbdi++) {
        if (!common.isNullOrEmpty(liaojianBaseData1[mbdi].sou1) && !common.isNullOrEmpty(liaojianBaseData1[mbdi].des)) {
          liaojianBaseDataAcSetMap.put(liaojianBaseData1[mbdi].sou1, liaojianBaseData1[mbdi].des);
          liaojianDestNameSet.add(liaojianBaseData1[mbdi].sou1);
        }
      }
      for (var mbdi = 0; mbdi < liaojianBaseData2.length; mbdi++) {
        if (!common.isNullOrEmpty(liaojianBaseData2[mbdi].sou2) && !common.isNullOrEmpty(liaojianBaseData2[mbdi].des)) {
          liaojianBaseDataCostCenterMap.put(liaojianBaseData2[mbdi].sou2, liaojianBaseData2[mbdi].des);
        }
      }
    }
    for (var i = 0; i < rows.length; i++) {
        // 1、状态校验
        if (rows[i].confirm_status == 'CONFIRMED') {
            error1_list.add(rows[i].order_no);
            continue;
        }
        if (rows[i].dispatch_status == 'OR_PLANNED') {
            error2_list.add(rows[i].order_no);
            continue;
        }
        // 2、车型/箱型、运输方式校验
        if (common.isNullOrEmpty(rows[i].equipment)) {
            error_message = error_message + '订单['+ rows[i].order_no +']的车型/箱型为空,无法确认;'
            continue;
        }else{
            if(rows[i].equipment=='配载' && rows[i].execute_bu=='ESBU' && rows[i].order_type.indexOf("国内")>=0 && common.isNullOrEmpty(rows[i].billing_weight)){
                error_message = error_message + '订单['+ rows[i].order_no +']的车型为配载时计费重量为空,无法确认;'
                continue;
            }else if(rows[i].equipment=='配载' && rows[i].execute_bu=='ESBU' && rows[i].order_type.indexOf("国内")>=0 && parseFloat(rows[i].billing_weight)<=0){
                error_message = error_message + '订单['+ rows[i].order_no +']的车型为配载时计费重量不能小于0'
                continue;
            }
        }
        if (common.isNullOrEmpty(rows[i].transport_mode)) {
            error_message = error_message + '订单['+ rows[i].order_no +']的运输方式为空，无法确认;'
            continue;
        }
        // 250605 gaoyang 增加成本中心-销售区域匹配是否一致、销售区域不为空、销售类型不为空
        if (common.isNullOrEmpty(rows[i].cost_center)) {
            error_message = error_message + '订单['+ rows[i].order_no +']的成本中心为空，无法确认;'
            continue;
        }
        //结算公司校验
        if (!common.isNullOrEmpty(rows[i].clearing_company)) {
            var flag=false
            clearing_company_code_list.forEach(function (clearing_company_code){
                if(rows[i].clearing_company==clearing_company_code.code){
                    flag=true
                }
            })
            if(!flag){
                error_message = error_message + '订单['+ rows[i].order_no +']的结算公司['+rows[i].clearing_company+']不正确,无法确认;'
                continue;
            }
        }
        if (rows[i].execute_bu == 'CMBU' || rows[i].execute_bu == 'MMBU') {
          if (common.isNullOrEmpty(rows[i].sales_area)) {
            error_message = error_message + '订单['+ rows[i].order_no +']的销售区域为空，无法确认;'
            continue;
          }
          if (common.isNullOrEmpty(rows[i].early_pickup_date)) {
                error_message = error_message + '订单['+ rows[i].order_no +']的要求提货时间为空，无法确认;'
                continue;
          }
          if (common.isNullOrEmpty(rows[i].channel)) {
            error_message = error_message + '订单['+ rows[i].order_no +']的销售类型为空，无法确认;'
            continue;
          }

          //250928 gaoyang 增加CMBU料件业务相关校验
          var isNoTumCFlag = false;
          var isCIncoTerm = false;
          if (rows[i].inco_term.toString().toUpperCase().indexOf('C') == 0) {
           isCIncoTerm = true;
          }
          if (rows[i].order_type=="国际料件" && rows[i].clearing_company != 'TUM' && rows[i].clearing_company != 'TUS' && isCIncoTerm) {
            //非TUM/TUS的C条款料件业务，下述称泰越工厂业务
            isNoTumCFlag=true;
          }
          if (rows[i].order_type=="国际料件" && rows[i].execute_bu=='CMBU') {
            //1、成本中心不能为空，且非泰越工厂业务的成本中心不能为0
            if (common.isNullOrEmpty(rows[i].cost_center)) {
              //料件业务的成本中心不能为空
              throw '料件业务的成本中心不能为空'
            }else {
              if (!isNoTumCFlag && rows[i].cost_center == '0') {
                //非泰越工厂业务的成本中心不能为0
                throw '仅[非TUM/TUS的C条款料件业务]的成本中心可以为0，其他料件业务的成本中心不可填0'
              }
            }
            //2、C条款的目的地必须和参数配置保持一致；泰越工程业务的物料信息必须和参数配置保持一致
            if (isCIncoTerm) {
              //C条款目的地必填且为参数配置
              if (common.isNullOrEmpty(rows[i].dest_location_name)) {
                throw 'C条款的料件业务的目的地不能为空';
              }
              if (!liaojianBaseDataAcSetMap.get(rows[i].dest_location_name)) {
                throw 'C条款的料件业务的目的地必须填写'+liaojianDestNameSet+'中的一个';
              }
            }
            if (isNoTumCFlag) {
              if (common.isNullOrEmpty(rows[i].goods_info)) {
                throw '[非TUM/TUS的C条款料件业务]的物料信息不能为空'
              }else {
                if (!liaojianBaseDataCostCenterMap.get(rows[i].goods_info)) {
                  throw '物料维护['+ rows[i].goods_info +']错误'
                }
              }
            }
          }

          if (!check_map.cost_center_check) {
            var check_cost_center_list = $.queryService.select("md_base_data").eq("query_type", "SALE_ZONE_TO_COST_CENTER").isNull("is_active").findAll();
            var check_cost_center_map = common.hashMap();
            for (var k = 0; k < check_cost_center_list.length; k++) {
              check_cost_center_map.put(check_cost_center_list[k].des, 1);
            }
            check_map.cost_center_check = check_cost_center_map
          }

          if (rows[i].order_type!="国际料件") {
            //国际料件业务不校验
            if (check_map.cost_center_check.get(rows[i].cost_center)) {
              var cost_center = '';
              var sales_area_check_list = common.arrayList();
              if (!check_map.sales_area) {
                var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null and is_active is null group by sou1,sou2,des order by sou2";
                check_map.sales_area = $.queryService.jdbcTemplate.queryForList(sql);
              }
              sales_area_check_list = check_map.sales_area;
              for (var k = 0; k < sales_area_check_list.length; k++) {
                if (sales_area_check_list[k].sou1 == rows[i].sales_area) {
                  if (common.isNullOrEmpty(sales_area_check_list[k].sou2)) {
                    cost_center = sales_area_check_list[k].des;
                    logmsg("====成本中心为1"+cost_center)
                  }else {
                    if (sales_area_check_list[k].sou2 == rows[i].channel) {
                      // sou2不为空时
                      cost_center = sales_area_check_list[k].des;
                      break;
                    }
                  }
                }
              }
              logmsg("====成本中心为2"+cost_center)
              if (common.isNullOrEmpty(cost_center)) {
                error_message = error_message + '订单['+ rows[i].order_no +']以销售区域['+ rows[i].sales_area +']、销售类型['+ rows[i].channel +']未匹配到成本中心;'
                continue;
              }
              if (!common.isNullOrEmpty(rows[i].cost_center) && !common.isNullOrEmpty(cost_center)) {
                if (rows[i].cost_center != cost_center) {
                  error_message = error_message + '订单['+ rows[i].order_no +']以销售区域['+ rows[i].sales_area +']、销售类型['+ rows[i].channel +']匹配到成本中心['+ cost_center +']和订单上填写的成本中心['+ rows[i].cost_center +']不一致;'
                  continue;
                }
              }
            }
          }
        }
        // 3、订单类型、运输方式、箱型/车型、国际贸易条款、提货地、目的地、国际起运港、校验及分段
        if (rows[i].order_type.indexOf("国内")>=0) {
            // 3.1、改为国内订单
            rows[i].confirm_status = 'CONFIRMED';
            //rows[i].support_line = '1LEG';
            success_list.add(rows[i].order_no);
            update_list.add(rows[i]);
        }else if (rows[i].order_type.indexOf("国际")>=0){
            // 国际支架贸易条款非空校验
            if (common.isNullOrEmpty(rows[i].inco_term)) {
                //error_message = error_message + '订单['+ rows[i].order_no +']的贸易条款为空，无法确认;'
                error_message += $.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.inco_term_is_null", [rows[i].order_no], "默认内容");
                continue;
            }
            if (rows[i].transport_mode == '陆运') {
                // 3.2、陆运为一段
                rows[i].confirm_status = 'CONFIRMED';
                //rows[i].support_line = '1LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else if (rows[i].equipment == 'LCL' || rows[i].equipment == 'AIR') {
                // 3.3、空运/拼柜为一段
                rows[i].confirm_status = 'CONFIRMED';
                //rows[i].support_line = '1LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else if (rows[i].inco_term.toString().indexOf('F')==0){
                // 3.4、F条款为一段
                rows[i].confirm_status = 'CONFIRMED';
                //rows[i].support_line = '1LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else if (rows[i].inco_term.toString().indexOf('D')==0) {
                // 3.5、D条款为三段
                rows[i].confirm_status = 'CONFIRMED';
                //rows[i].support_line = '2LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else {
                // 3.6、其他为两段
                rows[i].confirm_status = 'CONFIRMED';
                //rows[i].support_line = '2LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }
        }else {
            //error_message = error_message + '订单['+ rows[i].order_release_xid +']的订单类型错误，无法确认;'
            error_message += $.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.wrong_order_type", [rows[i].order_no], "默认内容");
            continue;
        }
    }

    if (update_list.length <= 0) {
        var message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.operate_fail");
        if (error1_list.length > 0) {
            //message = message + '订单' + error1_list + '已确认，无法重复确认；'
            message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.beed_confirmed", [error1_list], "默认内容");
        }
        if (error2_list.length > 0) {
            //message = message + '订单' + error2_list + '已调度，无法确认；'
            message += $.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.beed_dispatched", [error2_list], "默认内容");
        }
        if (error_message != '') {
            message = message + error_message;
        }
        response.message = message;
        response.code = "error";
    }else {
        $.queryService.batchUpdate("tm_order_release",update_list,"confirm_status","support_line");
        var message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.success");
        var code = "none";
        if (error1_list.length > 0 || error2_list.length > 0 || error_message != '') {
            //message = '订单' + success_list + '确认成功';
            message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.confirm_success",[success_list],'默认内容');
            code = 'error';
            if (error1_list.length > 0) {
                //message = message + '订单' + error1_list + '已确认，无法重复确认；'
                message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.beed_confirmed", [error1_list], "默认内容");
            }
            if (error2_list.length > 0) {
                //message = message + '订单' + error2_list + '已调度，无法确认；'
                message += $.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.beed_dispatched", [error2_list], "默认内容");
            }
            if (error_message != '') {
                message = message + error_message;
            }
        }
        response.message = message;
        response.code = code;
    }
}

//运输订单-取消确认
actions.tm_support_or_confirm_cancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var update_list = common.arrayList();
    var success_list = common.arrayList(); //校验通过
    var error1_list = common.arrayList(); //订单未确认
    var error2_list = common.arrayList(); //订单已调度
    var error3_list = common.arrayList(); //已生成运单
    var orIdList= common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        // 1、校验订单确认状态和批量调度状态
        if (rows[i].confirm_status != 'CONFIRMED') {
            error1_list.add(rows[i].order_no);
            continue;
        }
        if (rows[i].dispatch_status == 'PLANNED') {
            error2_list.add(rows[i].order_no);
            continue;
        }
        // 2、校验是否已生成运单
        var shipment_list = $.queryService.select("tm_shipment").eq("order_release_id",rows[i].id).findAll("id");
        if (shipment_list.length > 0) {
            error3_list.add(rows[i].order_no);
            continue;
        }
        // 3、构造更新数据
        rows[i].confirm_status = 'CANCEL';
        success_list.add(rows[i].order_no);
        update_list.add(rows[i]);
        orIdList.add(rows[i].id);
    }
    if (update_list.length <= 0) {
        var message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.operate_fail");
        if (error1_list.length > 0) {
            //message = message + '订单' + error1_list + '未确认，无法取消确认；'
            message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm_cancel.not_confirmed",[error1_list],'默认内容');
        }
        if (error2_list.length > 0) {
            //message = message + '订单' + error2_list + '已调度，无法取消确认；'
            message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm_cancel.beed_dispatched",[error2_list],'默认内容');
        }
        if (error3_list.length > 0) {
            //message = message + '订单' + error3_list + '已生成运单，无法取消确认；'
            message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm_cancel.have_shipment",[error3_list],'默认内容');
        }
        response.message = message;
        response.code = "error";
    }else {
        $.queryService.batchUpdate("tm_order_release",update_list,"confirm_status");
        var message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.success")
        var code = "none";
        if (error1_list.length > 0 || error2_list.length > 0 || error3_list.length > 0) {
            //message = '订单' + success_list + '确认成功';
            message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm_cancel.confirm_success",[success_list],'默认内容')
            code = 'error';
            if (error1_list.length > 0) {
                //message = message + '订单' + error1_list + '未确认，无法取消确认；'
                message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm_cancel.not_confirmed",[error1_list],'默认内容');
            }
            if (error2_list.length > 0) {
                //message = message + '订单' + error2_list + '已调度，无法取消确认；'
                message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm_cancel.beed_dispatched",[error2_list],'默认内容');

            }
            if (error3_list.length > 0) {
                //message = message + '订单' + error3_list + '已生成运单，无法取消确认；'
                message+=$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm_cancel.have_shipment",[error3_list],'默认内容');

            }
        }
        response.message = message;
        response.code = code;
    }
    $.queryService.createUpdate("tm_order_release").in("id", orIdList)
        .set("land_rate_id", null)
        .set("land_rate_name", null)
        .set("land_rate_label", null)
        .set("land_rate_time", null)
        .set("land_rate_name1", null)
        .set("trailer_rate_id", null)
        .set("trailer_rate_name", null)
        .set("trailer_rate_label", null)
        .set("trailer_rate_time", null)
        .set("trailer_rate_name1", null)
        .set("local_charge_rate_id", null)
        .set("local_charge_rate_name", null)
        .set("local_charge_rate_label", null)
        .set("local_charge_rate_time", null)
        .set("local_charge_rate_name1", null)
        .set("ocean_rate_id", null)
        .set("ocean_rate_name", null)
        .set("ocean_rate_label", null)
        .set("ocean_rate_time", null)
        .set("ocean_rate_name1", null)
        .set("ocean_dest_rate_id", null)
        .set("ocean_dest_rate_name", null)
        .set("ocean_dest_rate_label", null)
        .set("ocean_dest_rate_time", null)
        .update();

}

//运输订单-信息确认-打开panel
actions.tm_or_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        //throw '该功能不支持选择全部操作'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_or_BatchUpdateOpenPanel.not_select_all");
    }
    var map = common.hashMap();
    if (rows.length > 1) {
      var clearing_company_flag = true;
      var cost_center_flag = true;
      var source_location_name_flag = true;
      var dest_location_name_flag = true;
      var transport_mode_flag = true;
      var remark_flag = true;
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].clearing_company != rows[0].clearing_company) {
          clearing_company_flag = false;
        }
        if (rows[i].cost_center != rows[0].cost_center) {
          cost_center_flag = false;
        }
        if (rows[i].source_location_id != rows[0].source_location_id) {
          source_location_name_flag = false;
        }
        if (rows[i].dest_location_id != rows[0].dest_location_id) {
          dest_location_name_flag = false;
        }
        if (rows[i].transport_mode != rows[0].transport_mode) {
          transport_mode_flag = false;
        }
        if (rows[i].order_remark != rows[0].order_remark) {
          remark_flag = false;
        }
      }

      if (clearing_company_flag) {
        map.put("clearing_company",rows[0].clearing_company);
      }else {
        map.put("clearing_company",null);
      }

      if (cost_center_flag) {
        map.put("cost_center",rows[0].cost_center);
      }else {
        map.put("cost_center",null);
      }

      if (source_location_name_flag) {
        map.put("source_location_id",rows[0].source_location_id);
        map.put("source_location_name",rows[0].source_location_name);
      }else {
        map.put("source_location_name",null);
        map.put("source_location_id",null);
      }

      if (dest_location_name_flag) {
        map.put("dest_location_id",rows[0].dest_location_id);
        map.put("dest_location_name",rows[0].dest_location_name);
      }else {
        map.put("dest_location_name",null);
        map.put("dest_location_id",null);
      }

      if (transport_mode_flag) {
        map.put("transport_mode",rows[0].transport_mode);
      }else {
        map.put("transport_mode",null);
      }

      if (remark_flag) {
        map.put("order_remark",rows[0].order_remark);
      }else {
        map.put("order_remark",null);
      }
        map.put("project_id",null);
        map.put("supplier_id",null);
        map.put("supplier_name",null);
        map.put("project_code",null);
        map.put("project_name",null);
        map.put("carrier",null);
        map.put("carrier_id",null);
        map.put("port_of_source_location_name",null);
        map.put("port_of_source_location_id",null);
        map.put("port_of_dest_location_name",null);
        map.put("port_of_dest_location_id",null);
        map.put("equipment",null);
        map.put("equipment_id",null);
        map.put("early_pickup_date",null);
        map.put("arrange_date",null);
        map.put("goods_info",null);
        map.put("pi_no",null);
        map.put("tc_carrier",null);
        map.put("tc_carrier_id",null);
        map.put("order_type",null);
        map.put("channel",null);
        map.put("sales_area",null);
        map.put("bl_no",null);
        map.put("quotation_form",null);
        map.put("m_etd",null);
        map.put("m_eta",null);
        map.put("estimated_delivery_date",null);
        map.put("billing_weight",null);
        map.put("sub_pi",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'oRBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'oRBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//运输订单-信息更新-确认
actions.tmOrBatchUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.oRBatchUpdatePanel
    logmsg("====panel的值为"+common.toJson(panel))
    if(!common.isNullOrEmpty(panel.order_type) && panel.order_type.indexOf("国内")>=0){
        //国内信息更新
        if(common.isNullOrEmpty(panel.early_pickup_date)){
            throw '要求提货时间必填'
        }
        if(common.isNullOrEmpty(panel.bl_no) && rows[0].execute_bu!='ESBU'){
            throw '委托书号必填'
        }
    }
    var update_map=common.hashMap()
    update_map.put("clearing_company",panel.clearing_company)
    if(!common.isNullOrEmpty(panel.clearing_company)){
        //结算公司校验
       var company_list= $.queryService.select("md_clearing_company_query").eq("code",panel.clearing_company).findAll("id")
       if(company_list.size()<=0){
           throw '填写的结算公司['+panel.clearing_company+"]在系统中不存在,请检查"
       }
    }
    update_map.put("cost_center",panel.cost_center)
    update_map.put("project_id",panel.project_id)
    update_map.put("project_name",panel.project_name)
    update_map.put("project_code",panel.project_code)
    var projects=$.queryService.select("md_project").eq("project_code",panel.project_code).findAll("id")
    if(projects.size()<=0){
        update_map.put("project_id",null)
        update_map.put("project_name",panel.project_code)
        update_map.put("project_code",panel.project_code)
    }
    if(!common.isNullOrEmpty(panel.supplier_id)){
        update_map.put("supplier_id",panel.supplier_id)
        update_map.put("supplier_name",panel.supplier_name)
    }
    update_map.put("carrier_id",panel.carrier_id)
    update_map.put("carrier",panel.carrier)
    update_map.put("source_location_id",panel.source_location_id)
    update_map.put("bl_no",panel.bl_no)//委托书号
    if(!common.isNullOrEmpty(panel.source_location_id)){
        var location_list=$.queryService.select("md_location").eq("id",panel.source_location_id).findAll();
        update_map.put("source_location_country",location_list[0].country)
        update_map.put("source_location_province",location_list[0].province)
        update_map.put("source_location_city",location_list[0].city)
        update_map.put("source_location_district",location_list[0].district)
        update_map.put("source_location_description",location_list[0].description)
        if (location_list[0].name != panel.source_location_name) {
          throw '提货地出错，请重新在输入栏的下拉框中选择正确的提货地'
        }
    }else {
      if (!common.isNullOrEmpty(panel.source_location_name)) {
        throw '提货地出错，请重新在输入栏的下拉框中选择正确的提货地'
      }
    }
    update_map.put("source_location_name",panel.source_location_name)
    update_map.put("dest_location_id",panel.dest_location_id)
    if(!common.isNullOrEmpty(panel.dest_location_id)){
        var location_list=$.queryService.select("md_location").eq("id",panel.dest_location_id).findAll();
        update_map.put("dest_location_country",location_list[0].country)
        update_map.put("dest_location_province",location_list[0].province)
        update_map.put("dest_location_city",location_list[0].city)
        update_map.put("dest_location_district",location_list[0].district)
        update_map.put("dest_location_description",location_list[0].description)
        if (location_list[0].name != panel.dest_location_name) {
          throw '收货地出错，请重新在输入栏的下拉框中选择正确的收货地'
        }
    }else {
      if (!common.isNullOrEmpty(panel.dest_location_name)) {
        throw '收货地出错，请重新在输入栏的下拉框中选择正确的收货地'
      }
    }
    update_map.put("dest_location_name",panel.dest_location_name)
    update_map.put("transport_mode",panel.transport_mode)
    if (rows[0].order_type.indexOf("国际")>=0){
        update_map.put("port_of_source_location_id",panel.port_of_source_location_id)
        if(rows[0].order_type.indexOf("国际支架")>=0){
            if (!common.isNullOrEmpty(panel.port_of_source_location_id)) {
                var location_list=$.queryService.select("md_location").eq("id",panel.port_of_source_location_id).eq("type","port").findAll();
                if (location_list[0].name != panel.port_of_source_location_name) {
                    throw '起运港出错，请重新在输入栏的下拉框中选择正确的起运港'
                }
            }else {
                if (!common.isNullOrEmpty(panel.port_of_source_location_name)) {
                    throw '起运港出错，请重新在输入栏的下拉框中选择正确的起运港'
                }
            }

            if (!common.isNullOrEmpty(panel.port_of_dest_location_id)) {
                var location_list=$.queryService.select("md_location").eq("id",panel.port_of_dest_location_id).eq("type","port").findAll();
                if (location_list[0].name != panel.port_of_dest_location_name) {
                    throw '目的港出错，请重新在输入栏的下拉框中选择正确的目的港'
                }
            }else {
                if (!common.isNullOrEmpty(panel.port_of_dest_location_name)) {
                    throw '目的港出错，请重新在输入栏的下拉框中选择正确的目的港'
                }
            }
        }

        update_map.put("port_of_source_location_name",panel.port_of_source_location_name)


        update_map.put("port_of_dest_location_id",panel.port_of_dest_location_id)

        update_map.put("port_of_dest_location_name",panel.port_of_dest_location_name)
    }
    update_map.put("order_remark",panel.order_remark)
    if (!common.isNullOrEmpty(panel.equipment_id)) {
      var equipmentDataCheck = $.queryService.select("md_equipment").eq("id", panel.equipment_id).find();
      if (common.isNullOrEmpty(equipmentDataCheck)) {
        throw '车型/箱型出错，请重新在输入栏的下拉框中选择正确的车型'
      }else {
        if (equipmentDataCheck.code != panel.equipment) {
          throw '车型/箱型出错，请重新在输入栏的下拉框中选择正确的车型'
        }
      }
      update_map.put("equipment_id",panel.equipment_id)
      update_map.put("equipment",panel.equipment)
    }else {
      if (!common.isNullOrEmpty(panel.equipment)) {
        throw '车型/箱型出错，请重新在输入栏的下拉框中选择正确的车型'
      }
    }

    //250928 gaoyang 增加CMBU料件业务相关校验
    var order_type_check = rows[0].order_type
    var execute_bu_check = rows[0].execute_bu
    var liaojianBaseDataAcSetMap = common.hashMap();
    var liaojianBaseDataCostCenterMap = common.hashMap();
    var liaojianDestNameSet = new java.util.HashSet();
    if (order_type_check == '国际料件' && execute_bu_check=='CMBU') {
      var liaojianBaseData1 = $.queryService.select("md_base_data").eq("query_type","DEST_LOC_TO_CLEARING_COMPANY_INTERNAL").isNull("is_active").eq("execute_bu","CMBU").findAll();
      var liaojianBaseData2 = $.queryService.select("md_base_data").eq("query_type","CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER").isNull("is_active").eq("execute_bu","CMBU").findAll();
      for (var mbdi = 0; mbdi < liaojianBaseData1.length; mbdi++) {
        if (!common.isNullOrEmpty(liaojianBaseData1[mbdi].sou1) && !common.isNullOrEmpty(liaojianBaseData1[mbdi].des)) {
          liaojianBaseDataAcSetMap.put(liaojianBaseData1[mbdi].sou1, liaojianBaseData1[mbdi].des);
          liaojianDestNameSet.add(liaojianBaseData1[mbdi].sou1);
        }
      }
      for (var mbdi = 0; mbdi < liaojianBaseData2.length; mbdi++) {
        if (!common.isNullOrEmpty(liaojianBaseData2[mbdi].sou2) && !common.isNullOrEmpty(liaojianBaseData2[mbdi].des)) {
          liaojianBaseDataCostCenterMap.put(liaojianBaseData2[mbdi].sou2, liaojianBaseData2[mbdi].des);
        }
      }
    }

    if (rows.length == 1 && order_type_check == '国际料件' && common.isNullOrEmpty(panel.cost_center)) {
      throw '料件业务的成本中心不能为空';
    }
    for (var i = 0; i < rows.length; i++) {
      var clearing_company_check = common.isNullOrEmpty(panel.clearing_company) ? rows[i].clearing_company : panel.clearing_company;
      var inco_term_check = common.isNullOrEmpty(panel.inco_term) ? rows[i].inco_term : panel.inco_term;
      var cost_center_check = common.isNullOrEmpty(panel.cost_center) ? rows[i].cost_center : panel.cost_center;
      var dest_location_name_check = common.isNullOrEmpty(panel.dest_location_name) ? rows[i].dest_location_name : panel.dest_location_name;
      var goods_info_check = common.isNullOrEmpty(panel.goods_info) ? rows[i].goods_info : panel.goods_info;

      var isNoTumCFlag = false;
      var isCIncoTerm = false;
      if (inco_term_check.toString().toUpperCase().indexOf('C') == 0) {
       isCIncoTerm = true;
      }
      if (order_type_check=="国际料件" && clearing_company_check != 'TUM' && clearing_company_check != 'TUS' && isCIncoTerm) {
        //非TUM/TUS的C条款料件业务，下述称泰越工厂业务
        isNoTumCFlag=true;
      }

      if (order_type_check == '国际料件' && execute_bu_check=='CMBU') {
        //1、成本中心不能为空，且非泰越工厂业务的成本中心不能为0
        if (common.isNullOrEmpty(cost_center_check)) {
          //料件业务的成本中心不能为空
          throw '料件业务的成本中心不能为空'
        }else {
          if (!isNoTumCFlag && cost_center_check == '0') {
            //非泰越工厂业务的成本中心不能为0
            throw '仅[非TUM/TUS的C条款料件业务]的成本中心可以为0，其他料件业务的成本中心不可填0'
          }
        }


        //2、C条款的目的地必须和参数配置保持一致；泰越工程业务的物料信息必须和参数配置保持一致
        if (isCIncoTerm) {
          //C条款目的地必填且为参数配置
          if (common.isNullOrEmpty(dest_location_name_check)) {
            throw 'C条款的料件业务的目的地不能为空';
          }
          if (!liaojianBaseDataAcSetMap.get(dest_location_name_check)) {
            throw 'C条款的料件业务的目的地必须填写'+liaojianDestNameSet+'中的一个';
          }
        }
        if (isNoTumCFlag) {
          if (common.isNullOrEmpty(goods_info_check)) {
            throw '[非TUM/TUS的C条款料件业务]的物料信息不能为空'
          }else {
            if (!liaojianBaseDataCostCenterMap.get(goods_info_check)) {
              throw '物料维护['+ goods_info_check +']错误'
            }
          }
        }
      }
    }

    update_map.put("early_pickup_date",panel.early_pickup_date)
    update_map.put("arrange_date",panel.arrange_date)
    update_map.put("plan_arrange_date",panel.arrange_date)
    update_map.put("goods_info",panel.goods_info)
    update_map.put("pi_no",panel.pi_no)
    update_map.put("sub_pi",panel.sub_pi)
    //新增承运商
    update_map.put("carrier_id",panel.carrier_id)
    update_map.put("carrier",panel.carrier)
    update_map.put("m_etd",panel.m_etd)
    update_map.put("m_eta",panel.m_eta)
    update_map.put("estimated_delivery_date",panel.estimated_delivery_date)
    update_map.put("billing_weight",panel.billing_weight)
    if(!common.isNullOrEmpty(panel.channel)){
        update_map.put("channel",panel.channel)
    }
    if(!common.isNullOrEmpty(panel.sales_area)){
        update_map.put("sales_area",panel.sales_area)
    }
    if(!common.isNullOrEmpty(panel.bl_no)){
        update_map.put("bl_no",panel.bl_no)
    }
    if(!common.isNullOrEmpty(panel.quotation_form)){
        update_map.put("quotation_form",panel.quotation_form)
    }
    var order_release_id_list=common.arrayList()
    rows.forEach(function (row) {
        order_release_id_list.add(row.id)
    })
    var update = $.queryService.createUpdate("tm_order_release").in("id",order_release_id_list);
    for (var key in update_map) {
        if (order_release_id_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
                if(key=='clearing_company' && rows[0].execute_bu=='TBU'){
                    $.queryService.createUpdate("tm_order_release_line").in("order_release_id",order_release_id_list).set("ac_set",update_map[key]).update()
                }
            }
        }else {
            update.set(key,update_map[key]);
            if(key=='clearing_company' && rows[0].execute_bu=='TBU'){
                $.queryService.createUpdate("tm_order_release_line").in("order_release_id",order_release_id_list).set("ac_set",update_map[key]).update()
            }
        }

    }
    update.update()
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tmOrBatchUpdatePanelSubmit.success")
}

//运输订单-批量调度
actions.tm_order_release_batch_scheduling = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("======选中的数据为"+common.toJson(rows))
    var or_id_list=common.arrayList()
    rows.forEach(function (row){
        or_id_list.add(row.id)
    })
    rows=$.queryService.select("tm_order_release_query").in("id",or_id_list).findAll()
    var checkXlaneDate = common.hashMap();//处理国内业务时效，计算预计到达日期

    //250928 gaoyang 增加CMBU料件业务相关校验
    var liaojianBaseDataAcSetMap = common.hashMap();
    var liaojianBaseDataCostCenterMap = common.hashMap();
    var liaojianBaseDataCostCenterMap2 = common.hashMap();
    var liaojianDestNameSet = new java.util.HashSet();
    var liaojianBaseData1 = $.queryService.select("md_base_data").eq("query_type","DEST_LOC_TO_CLEARING_COMPANY_INTERNAL").isNull("is_active").eq("execute_bu","CMBU").findAll();
    var liaojianBaseData2 = $.queryService.select("md_base_data").eq("query_type","CLEARING_COMPANY_INTERNAL_PKG_ITEM_XID_TO_COST_CENTER").isNull("is_active").eq("execute_bu","CMBU").findAll();
    for (var mbdi = 0; mbdi < liaojianBaseData1.length; mbdi++) {
      if (!common.isNullOrEmpty(liaojianBaseData1[mbdi].sou1) && !common.isNullOrEmpty(liaojianBaseData1[mbdi].des)) {
        liaojianBaseDataAcSetMap.put(liaojianBaseData1[mbdi].sou1, liaojianBaseData1[mbdi].des);
        liaojianDestNameSet.add(liaojianBaseData1[mbdi].sou1);
      }
    }
    for (var mbdi = 0; mbdi < liaojianBaseData2.length; mbdi++) {
      if (!common.isNullOrEmpty(liaojianBaseData2[mbdi].sou1) && !common.isNullOrEmpty(liaojianBaseData2[mbdi].sou2) && !common.isNullOrEmpty(liaojianBaseData2[mbdi].des)) {
        liaojianBaseDataCostCenterMap.put(liaojianBaseData2[mbdi].sou2, liaojianBaseData2[mbdi].des);
        liaojianBaseDataCostCenterMap2.put(liaojianBaseData2[mbdi].sou1+'--'+liaojianBaseData2[mbdi].sou2, liaojianBaseData2[mbdi].des);
      }
    }

    rows.forEach(function (row) {
        if (row.order_type.indexOf("国内")>=0){
            //校验字段信息
            common.tm_check_inland_batch_schedule($,row)
            //处理时效
            if (row.execute_bu == 'CMBU' || row.execute_bu == 'MMBU') {
              var valid_days = common.isNullOrEmpty(row.equipment) ? 5 : (row.equipment.toString().indexOf('公铁')>=0 ? 15 : 5);
              var valid_source_location_city = common.isNullOrEmpty(row.source_location_city) ? row.sour__city : row.source_location_city;
              var valid_dest_location_city = common.isNullOrEmpty(row.dest_location_city) ? row.dest__city : row.dest_location_city;
              if (!common.isNullOrEmpty(valid_source_location_city) && !common.isNullOrEmpty(valid_dest_location_city)) {
                var checkXlaneStr = valid_source_location_city + '_' + valid_dest_location_city
                if (!checkXlaneDate[checkXlaneStr]) {
                  var checkXlaneDateList = $.queryService.select("md_x_lane").eq("source_location_city", valid_source_location_city).eq("dest_location_city", valid_dest_location_city).findAll();
                  if (checkXlaneDateList.length > 0) {
                    for (var i = 0; i < checkXlaneDateList.length; i++) {
                      if (checkXlaneDateList[i].is_active == '1') {
                        checkXlaneDate.put(checkXlaneStr, checkXlaneDateList[i].valid_days)
                        break;
                      }
                    }
                  }
                }
                valid_days = !checkXlaneDate[checkXlaneStr] ? valid_days : (common.isNullOrEmpty(row.equipment) ? checkXlaneDate[checkXlaneStr] : (row.equipment.toString().indexOf('公铁')>=0 ? 10+parseInt(checkXlaneDate[checkXlaneStr]) : checkXlaneDate[checkXlaneStr]))
                logmsg("==========valid_days===" + valid_days);
                logmsg("==========checkXlaneDate[checkXlaneStr]===" + checkXlaneDate[checkXlaneStr]);
              }
              row.local_eta = common.getNewDayToDayStrForInsert(new Date(new Date(row.early_pickup_date).getTime() + valid_days*1000*24*60*60))
            }
            //分别生成运单以及明细
            common.tm_inland_generate_shipment($,row)
            //更新调度状态
            $.queryService.createUpdate("tm_order_release").eq("id", row.id)
                .set("dispatch_status", "OR_PLANNED").update()
        }else{
            //字段校验
            common.tm_check_oversea_batch_schedule($,row)
            //生成运单和及明细
            common.tm_oversea_generate_shipment($,row,liaojianBaseDataAcSetMap,liaojianBaseDataCostCenterMap,liaojianBaseDataCostCenterMap2,liaojianDestNameSet)
            //更新调度状态
            $.queryService.createUpdate("tm_order_release").eq("id", row.id)
                .set("dispatch_status", "OR_PLANNED").update()
        }

    })
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_order_release_batch_scheduling.success");
    response.code = "none";
}
//国内订单批量调度字段校验
common.tm_check_inland_batch_schedule=function ($,row) {
    var attribute_map=common.hashMap()
    if(row.execute_bu=='TBU'){
        attribute_map=common.hashMap(
            "clearing_company",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.clearing_company"),
            "land_rate_id",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.land_rate_id"),
            "source_location_name",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.source_location_name"),
            "dest_location_name",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.dest_location_name"),
            "carrier",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.carrier"),
            "transport_mode",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.transport_mode"),
            "cost_center",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.cost_center"),
            "order_type",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.order_type"),
            "business_type",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.business_type"),
            "bl_no",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.bl_no")

        )
    }else if(row.execute_bu=='ESBU'){
        attribute_map=common.hashMap(
            "land_rate_id",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.land_rate_id"),
            "carrier",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.carrier")
        )
    }else{
        attribute_map=common.hashMap(
            "land_rate_id",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.land_rate_id"),
            "carrier",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.carrier"),
            "bl_no",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.bl_no")
        )
    }
    attribute_map.forEach(function (key,value) {
        if(common.isNullOrEmpty(row.business_type) || row.business_type.indexOf("自寄业务")<0){
            if (common.isNullOrEmpty(row[key])){
             //throw '订单号:'+row.order_release_xid+value+"不能为空"
              throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.value_not_empty", [row.order_no+value], "默认内容");
           }
        }

    })

    //判断是否已调度生成运单
    var shipment_list=$.queryService.select("tm_shipment").eq("order_release_id",row.id).findAll("id");
    if (shipment_list.length){
        //throw '订单号:'+row.order_release_xid+"已调度完成,请刷新重试"
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.been_dispatched", [row.order_no], "默认内容");

    }
}

//国内订单生成运单的公共方法
common.tm_inland_generate_shipment=function ($,row) {
    var shipment_list=common.arrayList()
    var shipment_no = "S"+$.businessNumberService.generateByCode("shipment_no");
    var shipment_map=common.tm_generate_shipment_body($,row)
    shipment_map.put("shipment_no",shipment_no)
    shipment_map.put("shipment_type","1")
    shipment_map.put("source_location_id",row.source_location_id)
    shipment_map.put("source_location_name",row.source_location_name)
    shipment_map.put("source_location_description",row.source_location_description)
    shipment_map.put("dest_location_id",row.dest_location_id)
    shipment_map.put("dest_location_name",row.dest_location_name)
    shipment_map.put("shipment_name",row.source_location_name+"-"+row.dest_location_name)
    shipment_map.put("port_of_source_location_id",row.port_of_source_location_id)
    shipment_map.put("port_of_source_location_name",row.port_of_source_location_name)
    shipment_map.put("port_of_dest_location_id",row.port_of_dest_location_id)
    shipment_map.put("port_of_dest_location_name",row.port_of_dest_location_name)
    shipment_map.put("order_remark",row.order_remark)
    shipment_map.put("dest_location_description",row.dest_location_description);//新增详细地址
    shipment_map.put("is_cq_pq",row.is_cq_pq);//COPQ
    shipment_map.put("is_free",row.is_free);
    shipment_map.put("local_eta",row.local_eta);
    var or_line_list=$.queryService.select("tm_order_release_line").eq("order_release_id",row.id).findAll();
    var combined_current_grading=""
    var gradingSet = new java.util.HashSet();//去重参数
    if(or_line_list.size()>0){
        or_line_list.forEach(function (or){
            if(!common.isNullOrEmptyNew(or.current_grading)){
                //combined_current_grading+=or.current_grading+","
                gradingSet.add(or.current_grading);
            }

        })
        /*if(!common.isNullOrEmptyNew(combined_current_grading)){
            combined_current_grading=combined_current_grading.substring(0,combined_current_grading.lastIndexOf(","))
        }*/
    }
    var rawStr=gradingSet.toString();
    combined_current_grading =rawStr.substring(1, rawStr.length() - 1);
    shipment_map.put("combined_current_grading",combined_current_grading);
    shipment_list.add(shipment_map)
    logmsg("======生成的国内运单列表为"+common.toJson(shipment_list))
    $.queryService.batchInsert("tm_shipment", shipment_list);

    var task001 = $.newTaskContext('carrier_transport_sync_task')
    var args001=[]
    args001[0]=shipment_list
    $.task(task001, args001)
    if((row.execute_bu=='CMBU' || row.execute_bu=='MMBU') && row.order_type.indexOf("国内")>=0){
        if(row.execute_bu=='MMBU'){
            common.generate_lw_pod($,shipment_list)
        }else if(row.execute_bu=='CMBU'){
            var last_str=row.bl_no.substring(row.bl_no.lastIndexOf("-"),row.bl_no.length)
            logmsg("===最后两位为"+last_str)
            if(last_str.toUpperCase()=='-D' || last_str.toUpperCase()=='-R' || last_str.toUpperCase()=='-Y' || last_str.toUpperCase()=='-Z'){
                common.generate_lw_pod($,shipment_list)
            }
        }
    }
    if(row.execute_bu=='ESBU'){
        //储能的生成运单之后直接生成回单
        common.generate_lw_pod($,shipment_list)
    }
    //生成运单明细shipment_no,shipment_map.id,row.dest_location_id
    logger.info("======palletNumber========="+row.palletNumber)
    if(!common.isNullOrEmptyNew(row.palletNumber)){
         if(row.palletNumber==0){
            //hss 20250410 按照托盘调度，只有第一个运单生成明细，其他的运单不生产运单明细。
            common.tm_generate_shipment_line($,row.id,shipment_map,or_line_list);
         }
    }else{
        //其他非情况按托的情况，直接走该方法
        common.tm_generate_shipment_line($,row.id,shipment_map,or_line_list)
    }

    if(row.execute_bu=='CMBU'){
        try {
            var shipment_id_list = common.arrayList()
            shipment_list.forEach(function (shipment) {
                shipment_id_list.add(shipment.id)
            })
            var shipmentListIn = $.queryService.select("tm_shipment_query").in("id", shipment_id_list).findAll()
            common.tm_resolve_loading_plan_result($, shipmentListIn)
            //组件国内同时也要调用计费方法
            //common.tm_shipment_billing2($,shipmentListIn)
        } catch (e) {
            logmsg("====调用装车计划接口报错或计费为"+e)
        }
    }else if(row.execute_bu=='TBU'){
        if( row.data_source =="input" ){
            common.generate_lw_pod($,shipment_list);//支架来源是人工导入的时候自动生成回单数据
        }else{
            //国内支架-生成运单时自动推送WMS(人工导入不推）
            try {
                var shipmentZjListId = common.arrayList()
                shipment_list.forEach(function (shipment) {
                    shipmentZjListId.add(shipment.id)
                })
                var shipmentZjIn = $.queryService.select("tm_shipment").in("id", shipmentZjListId).findAll()
                //===循环处理车次信息====
                common.loading_plan_to_wms ($,  shipmentZjIn, "I");
            } catch (e) {
                logmsg("====支架调用装车计划接口报错为"+e)
            }
        }

    }

}
//构造运单的公共方法
common.tm_generate_shipment_body=function($,row){
    var shipment_map=common.hashMap()
    shipment_map.put("order_release_id",row.id)
    shipment_map.put("order_no",row.order_no)
    shipment_map.put("order_base_id",row.order_base_id)
    shipment_map.put("order_base_no",row.order_base_no)
    shipment_map.put("clearing_company",row.clearing_company)
    shipment_map.put("channel",row.channel)
    shipment_map.put("free_qty",row.free_qty)
    shipment_map.put("project_id",row.project_id)
    shipment_map.put("project_name",row.project_name)
    shipment_map.put("project_code",row.project_code)
    shipment_map.put("total_mw",row.total_mw==null?row.project_size:row.total_mw);//项目容量
    shipment_map.put("pi_no",row.pi_no)
    shipment_map.put("sub_pi",row.sub_pi)
    shipment_map.put("supplier_id",row.supplier_id)
    shipment_map.put("supplier_name",row.supplier_name)
    shipment_map.put("carrier",row.carrier)
    shipment_map.put("carrier_id",row.carrier_id)
    shipment_map.put("bl_no",row.bl_no)
    shipment_map.put("hbl",row.hbl)
    shipment_map.put("ams_no",row.ams_no)
    shipment_map.put("entry_ship_no",row.entry_ship_no)
    shipment_map.put("transport_mode",row.transport_mode)
    shipment_map.put("cost_center",row.cost_center)
    shipment_map.put("eflow",row.eflow)
    shipment_map.put("order_type",row.order_type)
    shipment_map.put("business_type",row.business_type)
    shipment_map.put("early_pickup_date",row.early_pickup_date)
    shipment_map.put("project_manager",row.project_manager)
    shipment_map.put("equipment",row.equipment)
    shipment_map.put("equipment_id",row.equipment_id)
    shipment_map.put("land_rate_id",row.land_rate_id)
    shipment_map.put("land_rate_remark",row.land_rate_remark)
    shipment_map.put("land_rate_label",row.land_rate_label)
    shipment_map.put("land_rate_name",row.land_rate_name)
    shipment_map.put("budget_number",row.budget_number)
    shipment_map.put("currency",'RMB')
    shipment_map.put("cost_center_attribute",row.cost_center_attribute)
    shipment_map.put("item_goods",row.goods_info)
    shipment_map.put("pallets",row.pallets)
    shipment_map.put("qty",row.qty);//总片数
    shipment_map.put("power",row.power);//总功率
    shipment_map.put("weight_per_pallets",row.weight_per_pallets)
    shipment_map.put("volume_per_pallets",row.volume_per_pallets)
    shipment_map.put("lwh_per_pallets",row.lwh_per_pallets)
    shipment_map.put("weight",row.weight)
    shipment_map.put("volume",row.volume)
    shipment_map.put("release_batch",row.release_batch)
    shipment_map.put("execute_bu",row.execute_bu)
    shipment_map.put("inco_term",row.inco_term)
    shipment_map.put("entry_ship_no",row.entry_ship_no) //进仓编号
    shipment_map.put("booking_no",row.booking_no) //订舱号
    shipment_map.put("hbl",row.hbl) //hbl
    shipment_map.put("mbl",row.mbl) //mbl
    shipment_map.put("ams_no",row.ams_no) //AMS单号
    shipment_map.put("log_work_group",row.log_work_group) //物流工作组
    shipment_map.put("cms_work_group",row.cms_work_group) //单证关务工作组
    shipment_map.put("customer_name",row.customer_name) //客户
    shipment_map.put("customer_id",row.customer_id) //客户id
    shipment_map.put("quotation_form",row.quotation_form) //报价形式
    shipment_map.put("delivery_time",row.delivery_time) //货好时间
    shipment_map.put("data_source",row.data_source);//导入还是人工
    shipment_map.put("sales_area",row.sales_area);//销售区域
    shipment_map.put("supplier_full_name",row.supplier_full_name);//产品供应商全称
    shipment_map.put("consignee_name",row.consignee_name);//收货联系人备注
    shipment_map.put("import_license_number",row.import_license_number);//提货联系人备注
    shipment_map.put("single_power",row.single_power);
    shipment_map.put("order_remark",row.order_remark);//备注
    shipment_map.put("term_location_text",row.order_remark);//其他备注
    shipment_map.put("area_sub_no",row.area_sub_no);//区域细分
    shipment_map.put("saler",row.saler);//销售员
    shipment_map.put("salesman_responsible_area",row.salesman_responsible_area);//销售员负责区域
    shipment_map.put("billing_weight",row.billing_weight);//计费重量
    shipment_map.put("billing_volume",row.billing_volume);//计费体积
    shipment_map.put("shipping_advice_no",row.shipping_advice_no);//发货通知单号
     //srm新增字段
     shipment_map.put("new_ac_set",row.new_ac_set);//账套
     shipment_map.put("shipowner",row.shipowner);//船公司
     shipment_map.put("shipowner_id",row.shipowner_id);//船公司
     shipment_map.put("srm_box_no",row.srm_box_no);
     shipment_map.put("is_old_system",row.is_old_system);
     shipment_map.put("is_rate_bs",row.is_rate_bs);
     shipment_map.put("estimated_delivery_date",row.estimated_delivery_date);
    return shipment_map
}

//国际订单批量调度字段校验
common.tm_check_oversea_batch_schedule=function ($,row) {
    if (row.execute_bu=='TBU'){
        var attribute_map=common.hashMap(
            "clearing_company",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.clearing_company"),
            //"channel",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.channel"),
            "sales_area",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.sales_area"),
            //"module_type",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.module_type"),
            //"multimodal_transport",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.multimodal_transport"),
            "inco_term",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.inco_term"),
            "source_location_name",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.source_location_name"),
            //"carrier",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.carrier"),
            "early_pickup_date",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.early_pickup_date"),
            "bl_no",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.bl_no"),
            "transport_mode",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.transport_mode"),
            "cost_center",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.cost_center"),
            "order_type",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.order_type"),
            "business_type",$.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.business_type")
        )
        attribute_map.forEach(function (key,value) {
            if (common.isNullOrEmpty(row[key])){
                //throw '订单号:'+row.order_release_xid+value+"不能为空"
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.value_not_empty", [row.order_no+value], "默认内容");
            }
        })
        //有项目号校验pi和sub_pi必填
        /*if (!common.isNullOrEmpty(row.project_id)){
            if (common.isNullOrEmpty(row.pi_no)){
                //throw '订单号:'+row.order_release_xid+"PI不能为空"
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.pi_not_empty", [row.order_no], "默认内容");

            }else if(common.isNullOrEmpty(row.sub_pi)){
                //throw '订单号:'+row.order_release_xid+"SUB_PI不能为空"
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_oversea_batch_schedule.sub_pi_not_empty", [row.order_no], "默认内容");

            }
        }*/
    }
    /*if(((row.inco_term && (row.inco_term.indexOf("F")==0 || row.inco_term.indexOf("C")==0 || row.inco_term.indexOf("D")==0))) && common.isNullOrEmpty(row.trailer_rate_id) ){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.trailer_rate_not_empty", [row.order_no], "默认内容");
    }else if(((row.inco_term && (row.inco_term.indexOf("C")==0 || row.inco_term.indexOf("D")==0)) && common.isNullOrEmpty(row.ocean_rate_id))){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.ocean_rate_not_empty", [row.order_no], "默认内容");
    }*/
    if(row.inco_term && (row.inco_term.indexOf("C")==0 || row.inco_term.indexOf("D")==0 ) && common.isNullOrEmpty(row.ocean_rate_id)){
        throw "订单号:"+row.order_no+"海运费率不能为空"
    }else if(row.inco_term && row.inco_term.indexOf("D")==0 && common.isNullOrEmpty(row.ocean_dest_rate_id)){
        if(row.execute_bu!='TBU'){
            throw "订单号:"+row.order_no+"目的段费率不能为空"
        }
    }
    //判断是否已调度生成运单
    var shipment_list=$.queryService.select("tm_shipment").eq("order_release_id",row.id).findAll("id");
    if (shipment_list.length){
        //throw '订单号:'+row.order_release_xid+"已调度完成,请刷新重试"
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_check_inland_batch_schedule.been_dispatched", [row.order_no], "默认内容");

    }
}
//国际订单生成运单的公共方法
common.tm_oversea_generate_shipment=function ($,row,liaojianBaseDataAcSetMap,liaojianBaseDataCostCenterMap,liaojianBaseDataCostCenterMap2,liaojianDestNameSet) {
    var shipment_list=common.arrayList()
    //250928 gaoyang 增加CMBU料件业务相关校验
    var isNoTumCFlag = false;
    var isCIncoTerm = false;
    var innerAcSet = '';
    var costCenter = '';
    if (row.inco_term.toString().toUpperCase().indexOf('C') == 0) {
     isCIncoTerm = true;
    }
    if (row.order_type=="国际料件" && row.clearing_company != 'TUM' && row.clearing_company != 'TUS' && isCIncoTerm) {
      //非TUM/TUS的C条款料件业务，下述称泰越工厂业务
      isNoTumCFlag=true;
    }
    if (row.order_type=="国际料件") {
      //1、成本中心不能为空，且非泰越工厂业务的成本中心不能为0
      if (common.isNullOrEmpty(row.cost_center)) {
        //料件业务的成本中心不能为空
        throw '料件业务的成本中心不能为空'
      }else {
        if (!isNoTumCFlag && row.cost_center == '0') {
          //非泰越工厂业务的成本中心不能为0
          throw '仅[非TUM/TUS的C条款料件业务]的成本中心可以为0，其他料件业务的成本中心不可填0'
        }
      }
      //2、C条款的目的地必须和参数配置保持一致；泰越工程业务的物料信息必须和参数配置保持一致
      if (isCIncoTerm) {
        //C条款目的地必填且为参数配置
        if (common.isNullOrEmpty(row.dest_location_name)) {
          throw 'C条款的料件业务的目的地不能为空';
        }
        if (!liaojianBaseDataAcSetMap.get(row.dest_location_name)) {
          throw 'C条款的料件业务的目的地必须填写'+liaojianDestNameSet+'中的一个';
        }else {
          innerAcSet = liaojianBaseDataAcSetMap.get(row.dest_location_name);
        }
      }
      if (isNoTumCFlag) {
        if (common.isNullOrEmpty(row.goods_info)) {
          throw '[非TUM/TUS的C条款料件业务]的物料信息不能为空'
        }else {
          var costCenterCheckSou = innerAcSet + '--' + row.goods_info;
          if (!liaojianBaseDataCostCenterMap.get(row.goods_info)) {
            throw '物料维护['+ row.goods_info +']错误'
          }else {
            if (!liaojianBaseDataCostCenterMap2.get(costCenterCheckSou)) {
              costCenter = 'N';
            }else {
              costCenter = liaojianBaseDataCostCenterMap2.get(costCenterCheckSou);
            }
          }
        }
      }
    }
    logmsg("========isNoTumCFlag======" + isNoTumCFlag);
    logmsg("========isCIncoTerm======" + isCIncoTerm);
    logmsg("========innerAcSet======" + innerAcSet);
    logmsg("========costCenter======" + costCenter);
    var shipment_no = "S"+$.businessNumberService.generateByCode("shipment_no");
    var shipment_map=common.tm_generate_oversea_shipment_body($,row)
    var ac_set_2=""
    var ac_set_3=""
    var ac_set_4=""
    if(row.execute_bu=='ESBU'){
        //储能拆分账套
        var ac_sets= row.sales_path.split("-")
        logmsg("====销售路径拆分的结果为"+ac_sets)
        try {
            ac_set_2 = ac_sets[0]
            ac_set_3 = ac_sets[1]
            ac_set_4 = ac_sets[2]
        } catch (e) {
            logmsg("====拆分销售路径报错"+e)
        }
    }
    shipment_map.put("shipment_no",shipment_no)
    shipment_map.put("shipment_type","2")
    shipment_map.put("source_location_id",row.source_location_id)
    shipment_map.put("source_location_name",row.source_location_name)
    shipment_map.put("dest_location_id",row.port_of_source_location_id)
    shipment_map.put("dest_location_name",row.port_of_source_location_name)
    shipment_map.put("dest_location_description",row.dest_location_description);//新增详细地址
    shipment_map.put("currency",'RMB')
    shipment_map.put("trailer_rate_id",row.trailer_rate_id)
    shipment_map.put("trailer_rate_name",row.trailer_rate_name)
    shipment_map.put("trailer_rate_label",row.trailer_rate_label)
    shipment_map.put("local_charge_rate_id",row.local_charge_rate_id)
    shipment_map.put("local_charge_rate_name",row.local_charge_rate_name)
    shipment_map.put("local_charge_rate_label",row.local_charge_rate_label)
    shipment_map.put("land_rate_id",row.land_rate_id)
    shipment_map.put("land_rate_remark",row.land_rate_remark)
    shipment_map.put("land_rate_label",row.land_rate_label)
    shipment_map.put("land_rate_name",row.land_rate_name)
    shipment_map.put("is_cq_pq",row.is_cq_pq);//COPQ
    shipment_map.put("is_free",row.is_free);
    shipment_map.put("shipment_name",row.source_location_name+"-"+row.port_of_source_location_name)
    if(row.execute_bu=='ESBU'){
        shipment_map.put("clearing_company",ac_set_2);
    }
    if (!common.isNullOrEmpty(row.tc_carrier_id)){
        //订单拖车段承运商不为空时,拖车段运单承运商使用拖车承运商
        shipment_map.put("carrier_id",row.tc_carrier_id)
        shipment_map.put("carrier",row.tc_carrier)
    }

    //250928 GAOYANG CMBU国际料件业务增加内部结算公司和第二段结算公司、成本中心的匹配
    if (row.execute_bu=='CMBU' && row.order_type=='国际料件') {
      if (isNoTumCFlag) {
        //泰越工厂业务的第一段成本中心为0，内部结算公司为参数配置
        shipment_map.put("cost_center", "0");
        if (common.isNullOrEmpty(innerAcSet)) {
          throw '出错，请刷新后重试'
        }
        shipment_map.put("inner_clearing_company", innerAcSet);
        shipment_map.put("inner_clearing_company_erpid", null);
      }
    }

    logmsg("========shipment_map====111==" + common.toJson(shipment_map));
    shipment_list.add(shipment_map)
    if(row.transport_mode=='1'){
        //拆成两段
        var shipment_map7=common.tm_generate_oversea_shipment_body($,row)

        if (row.execute_bu=='CMBU' && row.order_type=='国际料件') {
          if (isNoTumCFlag) {
            //泰越工厂业务的第二段成本中心为参数配置，内部结算公司为参数配置，内部结算公司为空
            shipment_map7.put("clearing_company", innerAcSet);
            shipment_map7.put("clearing_company_erpid", null);
            shipment_map7.put("clearing_company_name", null);
            shipment_map7.put("inner_clearing_company", null);
            shipment_map7.put("inner_clearing_company_erpid", null);
            if (common.isNullOrEmpty(costCenter)) {
              throw '出错，请刷新后重试'
            }
            shipment_map7.put("cost_center", costCenter);
          }
        }

        shipment_no = "S"+$.businessNumberService.generateByCode("shipment_no");
        shipment_map7.put("shipment_no",shipment_no)
        shipment_map7.put("shipment_type","7")
        shipment_map7.put("source_location_id",row.port_of_source_location_id)
        shipment_map7.put("source_location_name",row.port_of_source_location_name)
        shipment_map7.put("dest_location_id",row.dest_location_id)
        shipment_map7.put("dest_location_name",row.dest_location_name)
        shipment_map7.put("currency","USD")
        shipment_map7.put("ocean_rate_id",row.ocean_rate_id)
        shipment_map7.put("ocean_rate_name",row.ocean_rate_name)
        shipment_map7.put("ocean_rate_label",row.ocean_rate_label)
        shipment_map7.put("ocean_dest_rate_id",row.ocean_dest_rate_id)
        shipment_map7.put("ocean_dest_rate_name",row.ocean_dest_rate_name)
        shipment_map7.put("ocean_dest_rate_label",row.ocean_dest_rate_label)
        shipment_map7.put("shipment_name",row.port_of_source_location_name+"-"+row.dest_location_name)
        shipment_list.add(shipment_map7)
    }else{
        //拆成三段
        var shipment_map2=common.tm_generate_oversea_shipment_body($,row)
        shipment_no = "S"+$.businessNumberService.generateByCode("shipment_no");
        shipment_map2.put("shipment_no",shipment_no)
        if(row.transport_mode=='2'){
            //海运
            shipment_map2.put("shipment_type","3")
            if(row.execute_bu=="TBU" && !common.isNullOrEmpty(row.budget_number)){
                shipment_map2.put("budget_number",row.budget_number+"_Sea")
            }
        }else if(row.transport_mode=='3'){
            //空运
            shipment_map2.put("shipment_type","5")
            if(row.execute_bu=="TBU" && !common.isNullOrEmpty(row.budget_number)){
                shipment_map2.put("budget_number",row.budget_number+"_Sea")
            }
        }else if(row.transport_mode=='4'){
            //铁运
            shipment_map2.put("shipment_type","6")
            if(row.execute_bu=="TBU" && !common.isNullOrEmpty(row.budget_number)){
                shipment_map2.put("budget_number",row.budget_number+"_Sea")
            }
        }
        if(row.execute_bu=='ESBU'){
            shipment_map2.put("clearing_company",ac_set_3);
        }
        shipment_map2.put("source_location_id",row.port_of_source_location_id)
        shipment_map2.put("source_location_name",row.port_of_source_location_name)
        shipment_map2.put("dest_location_id",row.port_of_dest_location_id)
        shipment_map2.put("dest_location_name",row.port_of_dest_location_name)
        shipment_map2.put("currency","USD")
        shipment_map2.put("ocean_rate_id",row.ocean_rate_id)
        shipment_map2.put("ocean_rate_name",row.ocean_rate_name)
        shipment_map2.put("ocean_rate_label",row.ocean_rate_label)
        shipment_map2.put("shipment_name",row.port_of_source_location_name+"-"+row.port_of_dest_location_name)

        if (row.execute_bu=='CMBU' && row.order_type=='国际料件') {
          if (isNoTumCFlag) {
            //泰越工厂业务的第二段成本中心为参数配置，内部结算公司为参数配置，内部结算公司为空
            shipment_map2.put("clearing_company", innerAcSet);
            shipment_map2.put("clearing_company_erpid", null);
            shipment_map2.put("clearing_company_name", null);
            shipment_map2.put("inner_clearing_company", null);
            shipment_map2.put("inner_clearing_company_erpid", null);
            if (common.isNullOrEmpty(costCenter)) {
              throw '出错，请刷新后重试'
            }
            shipment_map2.put("cost_center", costCenter);
          }
        }

        logmsg("========shipment_map2====111==" + common.toJson(shipment_map2));
        shipment_list.add(shipment_map2)
        var shipment_map3=common.tm_generate_oversea_shipment_body($,row)
        shipment_no = "S"+$.businessNumberService.generateByCode("shipment_no");
        shipment_map3.put("shipment_no",shipment_no)
        shipment_map3.put("shipment_type","4")
        shipment_map3.put("source_location_id",row.port_of_dest_location_id)
        shipment_map3.put("source_location_name",row.port_of_dest_location_name)
        shipment_map3.put("dest_location_id",row.dest_location_id)
        shipment_map3.put("dest_location_name",row.dest_location_name)
        shipment_map3.put("currency","USD")
        shipment_map3.put("ocean_dest_rate_id",row.ocean_dest_rate_id)
        shipment_map3.put("ocean_dest_rate_name",row.ocean_dest_rate_name)
        shipment_map3.put("ocean_dest_rate_label",row.ocean_dest_rate_label)
        shipment_map3.put("shipment_name",row.port_of_dest_location_name+"-"+row.dest_location_name)
        if(row.execute_bu=='ESBU'){
            shipment_map3.put("clearing_company",ac_set_4);
        }
        if (!common.isNullOrEmpty(row.abroad_carrier_id) || (row.execute_bu=='TBU' && row.inco_term.indexOf("D")==0)){
            //订单海外段承运商不为空时,运单承运商使用海外段承运商
            shipment_map3.put("carrier_id",row.abroad_carrier_id)
            shipment_map3.put("carrier",row.abroad_carrier)
        }
        shipment_list.add(shipment_map3)
    }
    logmsg("======生成的国际运单列表为"+common.toJson(shipment_list))
    common.checkUpObSubsribe($,row,shipment_list)
    $.queryService.batchInsert("tm_shipment", shipment_list);
    //调用承运商运输任务同步接口
    var task001 = $.newTaskContext('carrier_transport_sync_task')
    var args001=[]
    args001[0]=shipment_list
    $.task(task001, args001)

    shipment_list.forEach(function (shipment){
        //生成运单明细shipment.shipment_no,shipment.id,shipment.dest_location_id
        var or_line_list=$.queryService.select("tm_order_release_line").eq("order_release_id",row.id).findAll();
        common.tm_generate_shipment_line($,row.id,shipment,or_line_list)
    })
    if(row.execute_bu=='CMBU'){
        try {
            var shipment_id_list = common.arrayList()
            var shipment_all_id_list = common.arrayList()
            shipment_list.forEach(function (shipment) {
                shipment_all_id_list.add(shipment.id)
                if(shipment.shipment_type=='2' || shipment.shipment_type=='4'){

                }else{
                    shipment_id_list.add(shipment.id)
                }
            })
            var shipment_interface_list = $.queryService.select("tm_shipment").in("id", shipment_id_list).findAll()
            common.tm_resolve_loading_plan_result($, shipment_interface_list)
            //var shipment_all_list = $.queryService.select("tm_shipment_query").in("id", shipment_id_list).findAll()
            //组件国内同时也要调用计费方法
            //common.tm_shipment_billing2($,shipment_all_list)
        } catch (e) {
            logmsg("====调用装车计划接口或计费报错为"+e)
        }
        logmsg("====调用异步之前")
        //组件国际业务,运单明细要获取交易路径并且更新账套
        var task = $.newTaskContext('spl_match_ac_set_task')
        var task2 = $.newTaskContext('lj_sp_match_ac_set_task')
        var args=[]
        args[0]=shipment_list
        $.task(task, args)
        $.task(task2, args)
    }else if(row.execute_bu=='TBU'){
        var shipmentZjListId = common.arrayList()
        shipment_list.forEach(function (shipment) {
            if(shipment.shipment_type=='2'){
                shipmentZjListId.add(shipment.id)
            }
        })
        var shipmentZjInterface = $.queryService.select("tm_shipment").in("id", shipmentZjListId).findAll()
        if( row.data_source =="input" ){
            common.generate_lw_pod($,shipmentZjInterface);//支架来源是人工导入的时候自动生成回单数据
        }else{
            //国际支架-国际只推拖车段。
            try {

                //===循环处理车次信息====
                common.loading_plan_to_wms ($,  shipmentZjInterface, "I");
            } catch (e) {
                logmsg("====支架调用装车计划接口报错为"+e)
            }
        }

    }else if(row.execute_bu=='ESBU'){
        //储能的生成运单之后直接生成回单
        common.generate_lw_pod($,shipment_list)
    }

}
//国际运单体公共方法
common.tm_generate_oversea_shipment_body=function ($,row) {
    var shipment_map=common.hashMap()
    shipment_map.put("order_release_id",row.id)
    shipment_map.put("order_no",row.order_no)
    shipment_map.put("order_base_id",row.order_base_id)
    shipment_map.put("order_base_no",row.order_base_no)
    shipment_map.put("clearing_company",row.clearing_company)
    shipment_map.put("channel",row.channel)
    shipment_map.put("project_id",row.project_id)
    shipment_map.put("project_name",row.project_name)
    shipment_map.put("project_code",row.project_code)
    shipment_map.put("total_mw",row.total_mw)
    shipment_map.put("pi_no",row.pi_no)
    shipment_map.put("sub_pi",row.sub_pi)
    shipment_map.put("supplier_id",row.supplier_id)
    shipment_map.put("supplier_name",row.supplier_name)
    shipment_map.put("carrier",row.carrier)
    shipment_map.put("carrier_id",row.carrier_id)
    shipment_map.put("bl_no",row.bl_no)
    shipment_map.put("hbl",row.hbl)
    shipment_map.put("ams_no",row.ams_no)
    shipment_map.put("entry_ship_no",row.entry_ship_no)
    shipment_map.put("free_qty",row.free_qty)
    shipment_map.put("transport_mode",row.transport_mode)
    shipment_map.put("cost_center",row.cost_center)
    shipment_map.put("eflow",row.eflow)
    shipment_map.put("order_type",row.order_type)
    shipment_map.put("business_type",row.business_type)
    shipment_map.put("early_pickup_date",row.early_pickup_date)
    shipment_map.put("project_manager",row.project_manager)
    shipment_map.put("equipment",row.equipment)
    shipment_map.put("equipment_id",row.equipment_id)
    shipment_map.put("budget_number",row.budget_number)
    shipment_map.put("currency",'RMB')
    shipment_map.put("cost_center_attribute",row.cost_center_attribute)
    shipment_map.put("item_goods",row.goods_info)
    shipment_map.put("pallets",row.pallets)
    shipment_map.put("qty",row.qty);//总片数
    shipment_map.put("power",row.power);//总功率
    shipment_map.put("weight_per_pallets",row.weight_per_pallets)
    shipment_map.put("volume_per_pallets",row.volume_per_pallets)
    shipment_map.put("lwh_per_pallets",row.lwh_per_pallets)
    shipment_map.put("weight",row.weight)
    shipment_map.put("volume",row.volume)
    shipment_map.put("release_batch",row.release_batch)
    shipment_map.put("execute_bu",row.execute_bu)
    shipment_map.put("inco_term",row.inco_term)
    shipment_map.put("customer_inco_term",row.customer_inco_term)
    shipment_map.put("entry_ship_no",row.entry_ship_no) //进仓编号
    shipment_map.put("booking_no",row.booking_no) //订舱号
    shipment_map.put("hbl",row.hbl) //hbl
    shipment_map.put("mbl",row.mbl) //mbl
    shipment_map.put("ams_no",row.ams_no) //AMS单号
    shipment_map.put("log_work_group",row.log_work_group) //物流工作组
    shipment_map.put("cms_work_group",row.cms_work_group) //单证关务工作组
    shipment_map.put("multimodal_transport",row.multimodal_transport) //多式联运
    shipment_map.put("data_source",row.data_source)
    shipment_map.put("sales_area",row.sales_area);//销售区域
    shipment_map.put("region",row.region);//销售区域
    shipment_map.put("supplier_full_name",row.supplier_full_name);//产品供应商全称
    shipment_map.put("consignee_name",row.consignee_name);//收货联系人备注
    shipment_map.put("import_license_number",row.import_license_number);//提货联系人备注
    shipment_map.put("single_power",row.single_power);
    shipment_map.put("quotation_form",row.quotation_form) //报价形式
    shipment_map.put("customer_name",row.customer_name) //客户名称
    shipment_map.put("customer_id",row.customer_id) //客户id
    shipment_map.put("area_sub_no",row.area_sub_no) //区域细分
    shipment_map.put("saler",row.saler);//销售员
    shipment_map.put("billing_weight",row.billing_weight);//计费重量
    shipment_map.put("billing_volume",row.billing_volume);//计费体积
    //srm新增字段
    shipment_map.put("shipper",row.shipper);
    shipment_map.put("consignee",row.consignee);
    shipment_map.put("notify_party",row.notify_party);
    shipment_map.put("file_require",row.file_require);
    shipment_map.put("new_ac_set",row.new_ac_set);//账套
    shipment_map.put("shipowner",row.shipowner);//船公司
    shipment_map.put("shipowner_id",row.shipowner_id);//船公司
    shipment_map.put("srm_box_no",row.srm_box_no);
    shipment_map.put("route",row.route);//航线
    shipment_map.put("port_of_dest_location_id",row.port_of_dest_location_id);//目的港
    shipment_map.put("port_of_dest_location_name",row.port_of_dest_location_name);
    shipment_map.put("port_of_source_location_id",row.port_of_source_location_id);//起运港
    shipment_map.put("port_of_source_location_name",row.port_of_source_location_name);
    shipment_map.put("m_etd",row.m_etd);
    shipment_map.put("m_eta",row.m_eta);
    shipment_map.put("f_eta",row.f_eta);
    shipment_map.put("f_etd",row.f_etd);
    shipment_map.put("estimated_delivery_date",row.estimated_delivery_date);
    shipment_map.put("m_vsl_voy",row.m_vsl_voy);
    shipment_map.put("s_vsl_voy",row.f_vsl_voy);
    shipment_map.put("is_old_system",row.is_old_system);
    shipment_map.put("order_remark",row.order_remark);//备注
    shipment_map.put("term_location_text",row.order_remark);//其他备注
    shipment_map.put("module_type",row.module_type);//产品型号
    shipment_map.put("is_rate_bs",row.is_rate_bs);
    shipment_map.put("first_eta",row.first_eta);
    shipment_map.put("first_etd",row.first_etd);//原始etd
    shipment_map.put("shipping_advice_no",row.shipping_advice_no);//发货通知单号
    shipment_map.put("free_days",row.free_days);


    return shipment_map
}

//订单-取消调度的时候查询是否存在异常反馈费用
actions.order_release_back_abnormal_event = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_id_list=common.arrayList()
    var eventShipment = new java.util.HashSet();//所有运单号
    var eventList=common.arrayList();//异常头id
    var header = common.hashMap();//头
    var shipment_truck = common.arrayList();
    var isEvent=false;
    var isTruck=false;
    rows.forEach(function (row) {
        if(!common.isNullOrEmpty(row.id)){
            order_release_id_list.add(row.id)
        }
    })

    var shipments=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list).findAll()
    shipments.forEach(function (shipment) {
         //根据运单号查询异常信息
         var abnormalS=$.queryService.select("tm_abnormal_event").eq("shipment_no",shipment.shipment_no).findAll();
         abnormalS.forEach(function (aux) {
            eventShipment.add(aux.shipment_no);
            eventList.add(aux.id)
         })
         if (shipment.order_type.indexOf('国内')>=0 && !common.isNullOrEmpty(shipment.truck_no)) {
          shipment_truck.add(shipment.shipment_no);
         }
    })
    logger.info("eventShipment==="+eventShipment)
    //判断是否存在异常
    if(eventShipment.size()>0){
        isEvent=true;
        header.shipment_list=eventShipment;
    }
    if (shipment_truck.length > 0) {
      isTruck=true;
      header.shipment_truck=shipment_truck;
    }
    logger.info("isEvent==="+isEvent)
    header.is_event=isEvent;
    header.is_truck=isTruck;
    header.event_list=eventList;
  //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "deleteEvent",
        value: header
    };
}


//运输订单-取消调度
actions.tm_order_release_batch_schedule_cancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_id_list=common.arrayList()
    var aux = request.body.aux;
    rows.forEach(function (row) {
        order_release_id_list.add(row.id)
    })
    var shipments=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list).findAll()
    var shipment_id_list=common.arrayList()
    var delete_shipment_list=common.arrayList();//组件删除list
    var deleteTbushipment=common.arrayList();//支架删除list
    var podList=common.arrayList();//删除回单list
    var deleteTbuInlandMeandateList = common.arrayList();//TBU删除委托书发送记录list
    var deleteCmbuMmbuInlandMeandateList = common.arrayList();//CmbuMmbu删除委托书发送记录list
    var deleteEsbuInlandMeandateList = common.arrayList();//ESBU删除委托书发送记录list
    var truck_shipment_id_list = common.arrayList();
    shipments.forEach(function (shipment) {
        if(shipment.execute_bu=="CMBU"){
            if(shipment.push_wms_flag!="0"){
                shipment.put("push_wms_flag","2")
                delete_shipment_list.add(shipment)
            }
        }else if(shipment.execute_bu=="TBU"){
            if(shipment.wms_status=="1"){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.wms_status");
            }
             if(shipment.order_type.indexOf("国内")>=0){
                deleteTbushipment.add(shipment)

             }else if(shipment.order_type.indexOf("国际")>=0 && shipment.shipment_type=='2'){//国际拖车段才会传输wms
                if(shipment.data_source !="input"){
                    deleteTbushipment.add(shipment)
                }

             }
        }
        //删除回单：组件 hhs20250317
       if((shipment.execute_bu=='CMBU' || shipment.execute_bu=='MMBU') && shipment.order_type.indexOf("国内")>=0){
        var last_str=shipment.bl_no.substring(shipment.bl_no.lastIndexOf("-"),shipment.bl_no.length)
        logmsg("===最后两位为"+last_str)
        if(last_str.toUpperCase()=='-D' || last_str.toUpperCase()=='-R' || last_str.toUpperCase()=='-Y' || last_str.toUpperCase()=='-Z'){
            podList.add(shipment.id)
        }
      }else if(shipment.execute_bu=='TBU' &&  shipment.data_source=='input'){
             podList.add(shipment.id)
      }
        shipment_id_list.add(shipment.id)
        if (shipment.confirm_status=='CONFIRMED'){
            //throw "订单["+ shipment.order_release_gid.toString().replace("TRINA","") +"]对应的运单["+shipment.shipment_xid+"]物流已确认,不能取消调度"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_order_release_batch_schedule_cancel.shipment_confirmed", [shipment.order_no,shipment.shipment_no], "默认内容");
        }else if(!common.isNullOrEmptyNew(shipment.bs_close_time)){
            //throw "订单["+ shipment.order_release_gid.toString().replace("TRINA","") +"]对应的运单["+shipment.shipment_xid+"]"+"已关闭,不能取消调度"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_order_release_batch_schedule_cancel.shipment_closed", [shipment.order_no,shipment.shipment_no], "默认内容");
        }else if (shipment.order_type=="国内支架" && !common.isNullOrEmptyNew(shipment.send_email_date)) {
            //throw "订单["+ shipment.order_release_gid.toString().replace("TRINA.","") +"]对应的运单["+shipment.shipment_xid+"]已发送委托书,不能取消调度"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_order_release_batch_schedule_cancel.have_send_email_date", [shipment.order_no,shipment.shipment_no], "默认内容");
        }else if (shipment.wms_status=="1" && shipment.execute_bu=="TBU") {//如果wms已经作业，则无法取消调度
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_order_release_batch_schedule_cancel.wms_status_delete", [shipment.order_no,shipment.shipment_no], "默认内容");
        }

        if (shipment.order_type.indexOf("国内")>=0 && !common.isNullOrEmpty(shipment.send_email_date)) {
          if (shipment.execute_bu == 'TBU') {
            deleteTbuInlandMeandateList.add(shipment);
          }else if (shipment.execute_bu == 'CMBU' || shipment.execute_bu == 'MMBU') {
            deleteCmbuMmbuInlandMeandateList.add(shipment);
          }else if (shipment.execute_bu == 'ESBU') {
            deleteEsbuInlandMeandateList.add(shipment);
          }
        }
        if(shipment.send_zc_email=="1"){
            truck_shipment_id_list.add(shipment.id)
        }
    })
    //删除节点明细
    $.queryService.delete("tm_shipment_event").in("shipment_id",shipment_id_list).execute();


    //删除运单
    if(delete_shipment_list.size()>0){
        try {
            logmsg("====取消调度装车计划接口参数为"+common.toJson(delete_shipment_list))
            common.tm_resolve_loading_plan_result($, delete_shipment_list)
        } catch (e) {
            logmsg("====取消调度装车计划接口报错为"+e)
        }
        //尝试调用承运商运输任务接口
        var task001 = $.newTaskContext('carrier_transport_sync_task')
        var args001=[]
        args001[0]=delete_shipment_list
        $.task(task001, args001)
    }
    //删除运单,调用wms
    if(deleteTbushipment.size()>0){
        try {
            logmsg("====支架取消调度装车计划接口参数为"+common.toJson(deleteTbushipment))
            common.loading_plan_to_wms ($,  deleteTbushipment, "D");
        } catch (e) {
            logmsg("====支架取消调度装车计划接口报错为"+e)
        }
    }
    //===删除异常反馈信息===
    if(!common.isNullOrEmpty(aux) && !common.isNullOrEmpty(aux.event_list) && aux.event_list.length>0){
        logger.info("aux==="+aux.event_list.length)
        //删除头和明细
        $.queryService.delete("tm_abnormal_event").in("id",aux.event_list).execute()
        $.queryService.delete("tm_abnormal_event_cost").in("abnormal_event_id",aux.event_list).execute()
    }
    //删除回单信息
    if(podList.size()>0){
        $.queryService.delete("tm_lw_pod").in("shipment_id",podList).execute()
    }

    //删除委托书发送记录
    if (deleteTbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteTbuInlandMeandateList;
      try {
        actions.deleteTmTbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmTbuInlandMeandate================e============2================" + e)
      }
    }
    if (deleteCmbuMmbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteCmbuMmbuInlandMeandateList;
      try {
        actions.deleteTmCmbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmCmbuInlandMeandate================e============2================" + e)
      }
    }
    if (deleteEsbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteEsbuInlandMeandateList;
      try {
        actions.deleteTmCmbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmCmbuInlandMeandate====esbu============e============2================" + e)
      }
    }
    if(truck_shipment_id_list.size()>0){
        //查询运单信息
        var truck_shipment_list=$.queryService.select("tm_shipment_query").in("id",truck_shipment_id_list).findAll()
        var truck_map = truck_shipment_list.stream().collect(Collectors.groupingBy(function (row) {
            return row.source_location_id==null?"":row.source_location_id
        }));
        truck_map.forEach(function (key,list){
            //按照起始地分组发送邮箱
            common.sp_send_email_to_source_location($,list,"取消")
        })
    }

    $.queryService.delete("tm_shipment").in("id",shipment_id_list).execute();
    //添加删除运单明细
    $.queryService.delete("tm_shipment_line").in("shipment_id",shipment_id_list).execute();
    //更新订单状态为取消调度
    $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
        .set("dispatch_status", "OR_PLANNED_CANCEL").update()
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_order_release_batch_schedule_cancel.cancel_success");
}

//运输订单-修改承运商
actions.tm_or_change_carrier = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====aux为"+common.toJson(aux))

    var or_id_list = common.arrayList();
    var carrier_id_list = common.arrayList();
    var tc_carrier_id_list = common.arrayList();
    var abroad_carrier_id_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        or_id_list.add(rows[i].id);
    }
    rows=$.queryService.select("tm_order_release_query").in("id",or_id_list).findAll()
    for (var j = 0; j < rows.length; j++) {
        carrier_id_list.add(rows[j].land_rate_id);
        carrier_id_list.add(rows[j].ocean_rate_id);
        tc_carrier_id_list.add(rows[j].trailer_rate_id);
        abroad_carrier_id_list.add(rows[j].ocean_dest_rate_id);
    }

    var list=$.queryService.select("tm_shipment").in("order_release_id",or_id_list).findAll()
    if (list.length){
        //throw '勾选的订单存在已生成运单的订单,请检查'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_fob_change_carrier.have_shipment");
    }else{
        var update=$.queryService.createUpdate("tm_order_release").in("id",or_id_list)
        if(!common.isNullOrEmpty(aux.carrier)){
            if(carrier_id_list.size()>0){
                //判断要更改的承运商和费率的承运商是否一致
               var carriers= $.queryService.select("tm_basic_rate").in("id",carrier_id_list).isNotNull("carrier").findAll("carrier","rate_mark")
               if(carriers.size()>0){
                   carriers.forEach(function (carrier){
                       if(carrier.carrier!=aux.carrier){
                           //不一致 直接报错
                           throw "要更新的承运商"+aux.carrier+"和费率"+carrier.rate_mark+"的承运商"+carrier.carrier+"不一致,请先修改费率"
                       }
                   })
               }
            }
            update.set("carrier",aux.carrier)
            update.set("carrier_id",aux.carrier_id)
        }
        if(!common.isNullOrEmpty(aux.tc_carrier)){
            if(tc_carrier_id_list.size()>0){
                //判断要更改的承运商和费率的承运商是否一致
                var carriers= $.queryService.select("tm_basic_rate").in("id",tc_carrier_id_list).isNotNull("carrier").findAll("carrier","rate_mark")
                if(carriers.size()>0){
                    carriers.forEach(function (carrier){
                        if(carrier.carrier!=aux.tc_carrier){
                            //不一致 直接报错
                            throw "要更新的承运商"+aux.tc_carrier+"和费率"+carrier.rate_mark+"的承运商"+carrier.carrier+"不一致,请先修改费率"
                        }
                    })
                }
            }
            update.set("tc_carrier",aux.tc_carrier)
            update.set("tc_carrier_id",aux.tc_carrier_id)
        }
        if(!common.isNullOrEmpty(aux.abroad_carrier)){
            if(abroad_carrier_id_list.size()>0){
                //判断要更改的承运商和费率的承运商是否一致
                var carriers= $.queryService.select("tm_basic_rate").in("id",abroad_carrier_id_list).isNotNull("carrier").findAll("carrier","rate_mark")
                if(carriers.size()>0){
                    carriers.forEach(function (carrier){
                        if(carrier.carrier!=aux.abroad_carrier){
                            //不一致 直接报错
                            throw "要更新的承运商"+aux.abroad_carrier+"和费率"+carrier.rate_mark+"的承运商"+carrier.carrier+"不一致,请先修改费率"
                        }
                    })
                }
            }
            update.set("abroad_carrier",aux.abroad_carrier)
            update.set("abroad_carrier_id",aux.abroad_carrier_id)
        }
        update.update()
    }
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_fob_change_carrier.success");
}


//运输订单删除-根据来源不同分别回退到对应的发货通知或基础订单
actions.order_release_delete = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("===勾选的运输订单为"+common.toJson(rows))
    var or_id_list=common.arrayList()
    rows.forEach(function (row){
        or_id_list.add(row.id)
        //先判断来源为发货通知还是基础订单
        logmsg("===运输订单数据来源为"+row.or_generate_source)
        if (row.or_generate_source=='scp'){
            var shipping_advice_id_map = common.hashMap(); //用于记录涉及到的发货通知id
            //回退scp发货通知
            //1.查询运输订单明细
            var linesData = $.queryService.select("tm_order_release_line").ne("product_name","DEFAULT").eq("order_release_id",row.id).findAll();
            if (linesData.size() > 0) {
                // 3、循环基础订单明细
                for (var j = 0; j < linesData.length; j++) {
                    // 4、分别回退至发货通知明细
                    var sal_item=$.queryService.select("tm_scp_shipping_advice_line").eq("id",linesData[j].shipping_advice_line_id).findAll()[0]
                    sal_item.put("released_qty",sal_item.released_qty-linesData[j].qty)
                    sal_item.put("unreleased_qty",sal_item.unreleased_qty+linesData[j].qty)
                    sal_item.put("released_pallets",sal_item.released_pallets-linesData[j].pallets)
                    sal_item.put("unreleased_pallets",sal_item.unreleased_pallets+(common.isNullOrEmpty(linesData[j].pallets)?0:linesData[j].pallets))
                    logmsg("====要更新的item为"+common.toJson(sal_item))
                    $.queryService.update("tm_scp_shipping_advice_line",sal_item,"released_qty","unreleased_qty","released_pallets","unreleased_pallets");

                    // 5、记录发货通知gid
                    if (!shipping_advice_id_map[linesData[j].shipping_advice_id]) {
                        shipping_advice_id_map[linesData[j].shipping_advice_id] = linesData[j].shipping_advice_id;
                    }
                }
            }else {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.order_release_delete.no_line_data",[row.order_no],'默认内容');
            }
            // 循环记录的发货通知id，更新对应发放数量及状态
            for (var key in shipping_advice_id_map) {
                var shipping_advice_id = shipping_advice_id_map.get(key);
                var qty_list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("shipping_advice_id",shipping_advice_id).findAll("released_qty","unreleased_qty","qty","released_pallets","unreleased_pallets","pallets");
                var released_sum=0
                var unreleased_sum=0
                var released_sum1=0
                var unreleased_sum1=0
                qty_list.forEach(function (item){
                    released_sum+=item.released_qty
                    unreleased_sum+=item.unreleased_qty
                    released_sum1+=item.released_pallets
                    unreleased_sum1+=item.unreleased_pallets
                })
                if (released_sum==0 || common.isNullOrEmpty(released_sum==null?null:released_sum.toString())) {
                    //发放总数为0或为空-取消发放/未发放
                    $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","release_cancel").update();
                }else {
                    //发放总数不为0或不为空-部分发放
                    $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","partial_released").update();
                }
            }
        }else if(row.or_generate_source=='bpm'){
            //回退bpm发货通知
            var shipping_advice_no_map = common.hashMap(); //用于记录涉及到的发货通知id
            //回退scp发货通知
            //1.查询运输订单明细
            var linesData = $.queryService.select("tm_order_release_line").eq("order_release_id",row.id).findAll();
            if (linesData.size() > 0) {
                // 3、循环基础订单明细
                for (var j = 0; j < linesData.length; j++) {
                    // 4、分别回退至发货通知明细
                    var sal_item=$.queryService.select("tm_bpm_shipping_advice_line").eq("id",linesData[j].shipping_advice_line_id).findAll()[0]
                    sal_item.put("released_qty",sal_item.released_qty-linesData[j].qty)
                    sal_item.put("unreleased_qty",sal_item.unreleased_qty+linesData[j].qty)
                    sal_item.put("released_pallets",sal_item.released_pallets-linesData[j].pallets)
                    sal_item.put("unreleased_pallets",sal_item.unreleased_pallets+(common.isNullOrEmpty(linesData[j].pallets)?0:linesData[j].pallets))
                    logmsg("====要更新的item为"+common.toJson(sal_item))
                    $.queryService.update("tm_bpm_shipping_advice_line",sal_item,"released_qty","unreleased_qty","released_pallets","unreleased_pallets");

                    // 5、记录发货通知gid
                    if (!shipping_advice_no_map[linesData[j].shipping_advice_no]) {
                        shipping_advice_no_map[linesData[j].shipping_advice_no] = linesData[j].shipping_advice_no;
                    }
                }
            }else {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.order_release_delete.no_line_data",[row.order_no],'默认内容');
            }
            // 循环记录的发货通知号，更新对应发放数量及状态
            for (var key in shipping_advice_no_map) {
                var shipping_advice_no = shipping_advice_no_map.get(key);
                var qty_list=$.queryService.select("tm_bpm_shipping_advice_line_query").eq("shipping_advice_no",shipping_advice_no).findAll("released_qty","unreleased_qty","qty","released_pallets","unreleased_pallets","pallets");
                var released_sum=0
                var unreleased_sum=0
                var released_sum1=0
                var unreleased_sum1=0
                qty_list.forEach(function (item){
                    released_sum+=item.released_qty
                    unreleased_sum+=item.unreleased_qty
                    released_sum1+=item.released_pallets
                    unreleased_sum1+=item.unreleased_pallets
                })
                if (released_sum==0 || common.isNullOrEmpty(released_sum==null?null:released_sum.toString())) {
                    //发放总数为0或为空-取消发放/未发放
                    $.queryService.createUpdate("tm_bpm_shipping_advice").eq("shipping_advice_no",shipping_advice_no).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","release_cancel").update();
                }else {
                    //发放总数不为0或不为空-部分发放
                    $.queryService.createUpdate("tm_bpm_shipping_advice").eq("shipping_advice_no",shipping_advice_no).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","partial_released").update();
                }
            }
        }else if(row.or_generate_source=='srm'){
            var or_lines=$.queryService.select('tm_order_release_line').eq("order_release_id", row.id).findAll()
            or_lines.forEach(function (or_line){
                //更新发放状态
                $.queryService.createUpdate("tm_srm_packing").set("grant_status", "未发放").eq("id", or_line.shipping_advice_line_id).update();
                //删除料号明细
                $.queryService.delete('tm_order_release_item').eq("order_release_line_id", or_line.id).execute();
                var srm_shipment_ids= $.queryService.select("tm_srm_packing").eq("id", or_line.shipping_advice_line_id).findAll("srm_shipment_id")
                if(srm_shipment_ids.size()>0){
                    //更新车次表发放状态
                    $.queryService.createUpdate("tm_srm_shipment").set("grant_status", "未发放").eq("id", srm_shipment_ids[0].srm_shipment_id).update();
                }
            })
        }else if(row.or_generate_source=='ob'){
            var order_base_id=row.order_base_id;//基础订单id

            if(row.execute_bu=="TBU"){
                //查询如果删除的运输订单中包含is_rate_bs='1',如果包含，则复制给同一基础订单其他运输订单
                var linesCount = $.queryService.select("tm_order_release_line").eq("order_release_id",row.id).findAll("id","pallet_number");
                var orbCount = $.queryService.select("tm_order_base_line").eq("order_base_id",order_base_id).eq("released_qty",1).findAll("id");
                //如果基础订单和运输订单托盘数一致，则取消发放。
                if(linesCount.size()==orbCount.size()){
                    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("status","release_cancel").update();
                }else{
                    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("status","partial_released").update();

                }
                linesCount.forEach(function(aux){
                    //已发放数量调整为零
                    $.queryService.createUpdate("tm_order_base_line").eq("order_base_id",order_base_id).eq("pallet_number",aux.pallet_number)
                                             .set("released_qty",0).set("grant_status","未发放").update();
                })

                //删除料号明细
               $.queryService.delete('tm_order_release_item').eq("order_release_id", row.id).execute();
            }else{
                //回退基础订单
                //1、查询运输订单对应订单明细信息
                var deleteLineDataSql = "SELECT order_base_line_id,SUM(qty) AS qty,SUM(pallets) AS pallets FROM TRI_TM_ORDER_RELEASE_LINE WHERE order_release_id = '"+ row.id +"' GROUP BY order_base_line_id";
                logmsg("deleteLineDataSql==============" + deleteLineDataSql);
                var deleteLineDataList = $.queryService.jdbcTemplate.queryForList(deleteLineDataSql);
                logmsg("deleteLineDataList==============" + deleteLineDataList);

                for (var i = 0; i < deleteLineDataList.length; i++) {
                    var oblId = deleteLineDataList[i].order_base_line_id;
                    if (!common.isNullOrEmpty(oblId)) {
                        //2、根据基础订单明细ID，获取所有运输订单明细的汇总情况
                        var allLineDataSql = "SELECT nvl(SUM(orl.qty),0) as orl_qty, nvl(sum(orl.pallets),0) as orl_pallets FROM TRI_TM_ORDER_RELEASE_LINE orl WHERE order_base_line_id = '"+ oblId +"'";
                        logmsg("allLineDataSql==============" + allLineDataSql);
                        var allLineDataList = $.queryService.jdbcTemplate.queryForList(allLineDataSql);
                        logmsg("allLineDataList==============" + allLineDataList);

                        //3、更新基础订单明细数据
                        var updateSql = "UPDATE TRI_TM_ORDER_BASE_LINE SET "+
                            " unreleased_qty = qty - "+ allLineDataList[0].orl_qty +" + NVL("+ deleteLineDataList[i].qty +",0),"+
                            " released_qty = "+ allLineDataList[0].orl_qty +" - NVL("+ deleteLineDataList[i].qty +",0),"+
                            " unreleased_pallets = pallets - "+ allLineDataList[0].orl_pallets +" +  NVL("+ deleteLineDataList[i].pallets +",0),"+
                            " released_pallets = "+ allLineDataList[0].orl_pallets +" -  NVL("+ deleteLineDataList[i].pallets +",0)"+
                            " WHERE ID = '"+ oblId +"'"
                        logmsg("updateSql==============" + updateSql);
                        $.queryService.jdbcTemplate.update(updateSql);
                    }
                }

                //4、回滚基础订单
                var select_obl_sql = "select nvl(sum(released_qty),0) as released_sum,nvl(sum(unreleased_qty),0) as unreleased_sum,nvl(sum(QTY),0) as qty_sum from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ order_base_id +"'";
                logmsg("======select_obl_sql======" + select_obl_sql);
                var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
                logmsg("======select_obl_list======" + select_obl_list);
                if (select_obl_list.size() <= 0) {
                    throw '出错，请联系管理员处理'
                }else {
                    if (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()) {
                        // 全部发放
                        $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("released_qty",select_obl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
                    }else if (select_obl_list[0].unreleased_sum.toString() == select_obl_list[0].qty_sum.toString()) {
                        // 未发放
                        $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","release_cancel").update();
                    }else {
                        // 部分发放
                        $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","partial_released").update();
                    }
                }
            }


        }else if(row.or_generate_source=='esbu'){
            //储能发货通知的
            var shipping_advice_no_map = common.hashMap(); //用于记录涉及到的发货通知id
            //回退scp发货通知
            //1.查询运输订单明细
            var linesData = $.queryService.select("tm_order_release_line").eq("order_release_id",row.id).findAll();
            if (linesData.size() > 0) {
                // 3、循环基础订单明细
                for (var j = 0; j < linesData.length; j++) {
                    // 4、分别回退至发货通知明细
                    var sal_item=$.queryService.select("tm_esbu_shipping_advice_line").eq("id",linesData[j].shipping_advice_line_id).findAll()[0]
                    sal_item.put("released_qty",sal_item.released_qty-linesData[j].qty)
                    sal_item.put("unreleased_qty",sal_item.unreleased_qty+linesData[j].qty)
                    logmsg("====要更新的item为"+common.toJson(sal_item))
                    $.queryService.update("tm_esbu_shipping_advice_line",sal_item,"released_qty","unreleased_qty");

                    // 5、记录发货通知gid
                    if (!shipping_advice_no_map[linesData[j].shipping_advice_no]) {
                        shipping_advice_no_map[linesData[j].shipping_advice_no] = linesData[j].shipping_advice_no;
                    }
                }
            }else {
                throw row.order_no+"没有明细,请检查"
            }
            // 循环记录的发货通知id，更新对应发放数量及状态
            for (var key in shipping_advice_no_map) {
                var shipping_advice_no = shipping_advice_no_map.get(key);
                var qty_list=$.queryService.select("tm_esbu_shipping_advice_line").eq("shipping_advice_no",shipping_advice_no).findAll("released_qty","unreleased_qty","qty");
                var released_sum=0
                var unreleased_sum=0
                qty_list.forEach(function (item){
                    released_sum+=item.released_qty
                    unreleased_sum+=item.unreleased_qty
                })
                if (released_sum==0 || common.isNullOrEmpty(released_sum==null?null:released_sum.toString())) {
                    //发放总数为0或为空-取消发放/未发放
                    $.queryService.createUpdate("tm_esbu_shipping_advice").eq("shipping_advice_no",shipping_advice_no).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","release_cancel").update();
                }else {
                    //发放总数不为0或不为空-部分发放
                    $.queryService.createUpdate("tm_esbu_shipping_advice").eq("shipping_advice_no",shipping_advice_no).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","partial_released").update();
                }
            }
        }else if(row.data_source=='input'){
            logger.info("row.is_rate_bs===="+row.is_rate_bs)
        }else if(row.data_source=='TMS4'){
             //直接删除
        }else{
            //报错未知的数据来源
            throw '异常来源订单,请检查'
        }
        //人工录入直接删除
        if(row.is_rate_bs=="1"){
            var oreOther = $.queryService.select("tm_order_release").ne("id",row.id).eq("bl_no",row.bl_no).findAll("id");
            if(oreOther.size()>0){
                $.queryService.createUpdate("tm_order_release").eq("id",oreOther.get(0).id).set("is_rate_bs","1").update();
                $.queryService.createUpdate("tm_shipment").eq("order_release_id",oreOther.get(0).id).set("is_rate_bs","1").update();
                $.queryService.createUpdate("tm_settlement").eq("order_release_id",oreOther.get(0).id).set("is_rate_bs","1").update();
            }
        }
        //删除运输订单明细
        $.queryService.delete('tm_order_release_line').eq("order_release_id", row.id).execute();
    })
    //删除运输订单
    $.queryService.delete('tm_order_release').in("id", or_id_list).execute();

    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.success");
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}

//构造运单的公共方法shipment_no,shipment_id,dest_location_id
common.tm_generate_shipment_line=function($,order_release_id,shipment,or_line_list){
    //生成运单明细,运单明细和订单明细一一对应
    logmsg("======查到的运输订单明细为"+common.toJson(or_line_list))
    if(or_line_list.size()>0){
        var shipment_line_list=common.arrayList()
        or_line_list.forEach(function (or_line){
            var sl_map=common.hashMap()
            sl_map.put("shipment_line_no",shipment.shipment_no+"-"+or_line.order_line_no.split("-")[1])
            sl_map.put("order_release_line_no",or_line.order_line_no)
            sl_map.put("order_release_line_id",or_line.id)
            sl_map.put("order_base_id",or_line.order_base_id)
            sl_map.put("order_base_no",or_line.order_base_no)
            sl_map.put("order_base_line_id",or_line.order_base_line_id)
            sl_map.put("order_base_line_no",or_line.order_base_line_no)
            sl_map.put("shipping_advice_id",or_line.shipping_advice_id)
            sl_map.put("shipping_advice_no",or_line.shipping_advice_no)
            sl_map.put("shipping_advice_line_id",or_line.shipping_advice_line_id)
            sl_map.put("shipping_advice_line_no",or_line.shipping_advice_line_no)
            sl_map.put("shipment_no",shipment.shipment_no);//shipment_no
            sl_map.put("shipment_id",shipment.id)//shipment_id 运单id
            sl_map.put("product_id",or_line.product_id)
            sl_map.put("product_name",or_line.product_name)
            sl_map.put("product_code",or_line.product_code)
            sl_map.put("product_type",or_line.product_type)
            sl_map.put("category1",or_line.category1)
            sl_map.put("category2",or_line.category2)
            sl_map.put("category3",or_line.category3)
            sl_map.put("category4",or_line.category4)
            sl_map.put("source_location_id",or_line.source_location_id)
            sl_map.put("source_location_name",or_line.source_location_name)
            sl_map.put("source_location_postal",or_line.source_location_postal)
            sl_map.put("source_location_country",or_line.source_location_country)
            sl_map.put("source_location_province",or_line.source_location_province)
            sl_map.put("source_location_city",or_line.source_location_city)
            sl_map.put("source_location_district",or_line.source_location_district)
            sl_map.put("source_location_description",or_line.source_destination)
            sl_map.put("source_contact_id",or_line.source_contact_id)
            sl_map.put("source_contact_name",or_line.source_contact_name)
            sl_map.put("source_contact_tel",or_line.source_contact_tel)
            sl_map.put("reservoir_area",or_line.reservoir_area)
            sl_map.put("reservoir_area_id",or_line.reservoir_area_id)
            sl_map.put("reservoir_area_code",or_line.reservoir_area_code)
            sl_map.put("warehouse_id",or_line.warehouse_id)
            sl_map.put("warehouse_name",or_line.warehouse_name)
            sl_map.put("warehouse_refer_code",or_line.warehouse_refer_code)
            sl_map.put("lot_no",or_line.lot_no)
            sl_map.put("free_qty",or_line.free_qty)
            sl_map.put("qty",or_line.qty)
            sl_map.put("power",or_line.power)
            sl_map.put("total_power",(common.isNullOrEmpty(or_line.qty)?0:or_line.qty)*(common.isNullOrEmpty(or_line.power)?0:or_line.power))
            sl_map.put("volume",or_line.volume)
            sl_map.put("weight",or_line.weight)
            sl_map.put("pallets",or_line.pallets)
            sl_map.put("length",or_line.length)
            sl_map.put("width",or_line.width)
            sl_map.put("height",or_line.height)
            sl_map.put("volume_per_pallet",or_line.volume_per_pallet)
            sl_map.put("weight_per_pallet",or_line.weight_per_pallet)
            //明细新增支架托盘等参数hss 2025/2/12
            sl_map.put("pallet_number",or_line.pallet_number);//托盘
            sl_map.put("business_type",or_line.business_type);//业务类型
            sl_map.put("batch_no",or_line.batch_no);//批次
            sl_map.put("site_no",or_line.site_no);//地块
            sl_map.put("initial_address_id",or_line.initial_address_id);//原始地址
            sl_map.put("initial_address_name",or_line.initial_address_name);
            sl_map.put("initial_supplier",or_line.initial_supplier);//原始供应商
            sl_map.put("initial_supplier_id",or_line.initial_supplier_id);//原始供应商ID
            sl_map.put("initial_supplier_code",or_line.initial_supplier_code);//原始供应商代码
            sl_map.put("plastic_packaging_material",or_line.plastic_packaging_material);//塑料包材含量
            sl_map.put("package_type",or_line.package_type);
            sl_map.put("supplier",or_line.supplier);//供应商;
            sl_map.put("gpi",or_line.gpi);//GPI
            sl_map.put("region",or_line.region);//region
            sl_map.put("busbar",or_line.busbar);
            sl_map.put("color",or_line.color);
            sl_map.put("project_code",or_line.project_code);//项目编码
            sl_map.put("project_name",or_line.project_name);//项目名称
            sl_map.put("customer_id",or_line.customer_id);//客户
            sl_map.put("customer",or_line.customer_name);//客户名称
            sl_map.put("out_bond_inco_term",or_line.out_bond_inco_term);//出口贸易条款
            sl_map.put("customer_inco_term",or_line.customer_inco_term);//客户贸易条款
            sl_map.put("out_bond_ac_set",or_line.out_bond_ac_set);//出口工厂
            sl_map.put("salesman_responsible_area",or_line.salesman_responsible_area);//销售员负责区域
            sl_map.put("dest_contact",or_line.dest_contact);//联系人
            sl_map.put("dest_phone",or_line.dest_phone);//电话
            var budgetNumber =or_line.budget_number;

            if(or_line.execute_bu=='TBU'){
              //=========获取预算号==========
              //等于国际支架
              if(shipment.order_type.indexOf("国际")>=0){
                //海运、空运、铁运业务
                if(shipment.shipment_type=='3' || shipment.shipment_type=='5' || shipment.shipment_type=='6'){
                    if(shipment.is_cq_pq == "1" ){
                        budgetNumber=budgetNumber+"_Sea"
                      }else{
                         if(shipment.business_type=="销售业务" || shipment.business_type=="增补业务"
                            || shipment.business_type=="备货业务" || shipment.business_type=="退货业务"){
                                budgetNumber=budgetNumber+"_Sea"
                        }
                    }
                }
              }
            }
            sl_map.put("dest_location_id",common.isNullOrEmpty(or_line.dest_location_id)?shipment.dest_location_id:or_line.dest_location_id);//收货地址
            sl_map.put("dest_location_name",or_line.dest_location_name);
            sl_map.put("dest_location_description",or_line.dest_location_description);
            sl_map.put("dest_supplier_id",or_line.dest_supplier_id);//收货供应商
            sl_map.put("dest_supplier",or_line.dest_supplier);
            sl_map.put("srm_shipment_no",or_line.srm_shipment_no);//TMS车次号
            sl_map.put("srm_box_no",or_line.srm_box_no);//虚拟箱号
            sl_map.put("equipment",or_line.equipment);//箱型车型
            sl_map.put("equipment_id",or_line.equipment_id);
            sl_map.put("sales_route",or_line.sales_route);//销售路径
            sl_map.put("new_ac_set",or_line.new_ac_set);//账套
            if(shipment.order_type!='国际组件'){
                sl_map.put("ac_set",or_line.ac_set);//结算公司
            }
            sl_map.put("gd_no",or_line.gd_no);//关单号
            sl_map.put("packing_list_no",or_line.packing_list_no);//装箱单号
            sl_map.put("specification",or_line.specification);//规格
            sl_map.put("cost_center",or_line.cost_center);//成本中心
            sl_map.put("budget_number",budgetNumber);//预算号
            sl_map.put("current_grading",or_line.current_grading);//电流分档
            sl_map.put("pcs_source",or_line.pcs_source);
            sl_map.put("customer_pi",or_line.pi_no);//合同号
            sl_map.put("net_weight",or_line.net_weight);//净重
            sl_map.put("quantity",or_line.quantity);//件数
            sl_map.put("storage_require",or_line.storage_require);//存放要求
            sl_map.put("gb_no",or_line.gb_no);
          $.queryService.insert("tm_shipment_line", sl_map);//hss 调整循环单个插入
         //支架需要查询料号明细
         var shipmentItemList=common.arrayList();
         var oreItemList=$.queryService.select("tm_order_release_item").eq("order_release_line_id",or_line.id).findAll();
            if(oreItemList.size()>0){
                oreItemList.forEach(function (item){
                    var siMap=common.hashMap()
                    siMap.put("shipment_line_id",sl_map.id);
                    siMap.put("shipment_id",shipment.id);
                    siMap.put("shipment_no",shipment.shipment_no);
                    siMap.put("line_id",item.line_id);//行ID
                    siMap.put("product_name",item.product_name);//料号
                    siMap.put("item_goods",item.item_goods);//零件号
                    siMap.put("packing_specification",item.packing_specification);//包装规格
                    siMap.put("weight_per",item.weight_per);
                    siMap.put("qty",item.qty);//数量
                    siMap.put("net_weight",item.net_weight);//净重
                    siMap.put("gross_weight",item.gross_weight);//毛重
                    shipmentItemList.add(siMap)
                });
            }
            //插入item
            if(shipmentItemList.size()>0){
                $.queryService.batchInsert("tm_shipment_item", shipmentItemList);
            }
        })

    }
}


/**
* 查看物料明细
* 描述: 点击托盘查看，查看托盘对应的物料明细数据
* @param $
* @auth hss 20250220
*/
actions.order_release_item_pallet = function($, namespace, request, response) {
    logger.info("===================开始执行》查看物料明细数据========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var ids = aux.ids;
    var list = common.arrayList(); //list存放dataset数据集
    //查询托盘明细
    var data =$.queryService.select("tm_order_release_item").eq("order_release_line_id", ids).findAll();
    logger.info(data.size())
    list.addAll(data)
    //查询参数返回给费用明细页面
	response.code = "dataset";
	response.data = {
		name: "packingDetail",
		value: {
			"rows": list
		}
	};
 }

//运输订单-批量调度(承运商使用)
actions.tm_order_release_batch_scheduling_for_carrier = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var number = request.body.aux.number;
    if(isNaN(number)){
        throw '数量必须为数字'
    }else if(number<=0){
        throw '数量必须大于0'
    }
    logmsg("======选中的数据为"+common.toJson(rows))
    var or_id_list=common.arrayList()
    rows.forEach(function (row){
        or_id_list.add(row.id)
    })
    rows=$.queryService.select("tm_order_release_query").in("id",or_id_list).findAll()
    var checkXlaneDate = common.hashMap();//处理国内业务时效，计算预计到达日期
    rows.forEach(function (row) {
        //校验字段信息
        common.tm_check_inland_batch_schedule($,row)
        for (var i = 0; i < number; i++) {
            row.put("palletNumber",i);//当i等于0的时候,才会生成明细
            if(i!=0){
               row.pallets=0;
               row.qty=0;
               row.power=0;
            }
            //处理时效
            if (row.execute_bu == 'CMBU' || row.execute_bu == 'MMBU') {
              var valid_days = common.isNullOrEmpty(row.equipment) ? 5 : (row.equipment.toString().indexOf('公铁')>=0 ? 15 : 5);
              var valid_source_location_city = common.isNullOrEmpty(row.source_location_city) ? row.sour__city : row.source_location_city;
              var valid_dest_location_city = common.isNullOrEmpty(row.dest_location_city) ? row.dest__city : row.dest_location_city;
              if (!common.isNullOrEmpty(valid_source_location_city) && !common.isNullOrEmpty(valid_dest_location_city)) {
                var checkXlaneStr = valid_source_location_city + '_' + valid_dest_location_city
                if (!checkXlaneDate[checkXlaneStr]) {
                  var checkXlaneDateList = $.queryService.select("md_x_lane").eq("source_location_city", valid_source_location_city).eq("dest_location_city", valid_dest_location_city).findAll();
                  if (checkXlaneDateList.length > 0) {
                    for (var i = 0; i < checkXlaneDateList.length; i++) {
                      if (checkXlaneDateList[i].is_active == '1') {
                        checkXlaneDate.put(checkXlaneStr, checkXlaneDateList[i].valid_days)
                        break;
                      }
                    }
                  }
                }
                valid_days = !checkXlaneDate[checkXlaneStr] ? valid_days : (common.isNullOrEmpty(row.equipment) ? checkXlaneDate[checkXlaneStr] : (row.equipment.toString().indexOf('公铁')>=0 ? 10+parseInt(checkXlaneDate[checkXlaneStr]) : checkXlaneDate[checkXlaneStr]))
              }
              row.local_eta = common.getNewDayToDayStrForInsert(new Date(new Date(row.early_pickup_date).getTime() + valid_days*1000*24*60*60))
            }
            //分别生成运单以及明细
            common.tm_inland_generate_shipment($,row)
        }
        //更新调度状态
        $.queryService.createUpdate("tm_order_release").eq("id", row.id)
            .set("dispatch_status", "OR_PLANNED")
            .set("dispatch_type", "carrier")
            .update()
        //更新运单的调度方式
        $.queryService.createUpdate("tm_shipment").eq("order_release_id", row.id)
            .set("dispatch_type", "carrier")
            .update()
    })
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_order_release_batch_scheduling.success");
    response.code = "none";
}
//生成回单数据
common.generate_lw_pod=function ($,shipmen_list,pod_no){
    logmsg("===进来的运单列表为"+common.toJson(shipmen_list))
    var lw_pod_list=common.arrayList()
    var podNumberL = common.arrayList();
    shipmen_list.forEach(function (shipment){
        var lw_pod_map=common.hashMap()
        lw_pod_map.put("shipment_id",shipment.id)
        lw_pod_map.put("shipment_no",shipment.shipment_no)
        lw_pod_map.put("pod_no",common.isNullOrEmpty(pod_no)?shipment.shipment_no:pod_no)
        lw_pod_map.put("execute_bu",shipment.execute_bu)
        lw_pod_map.put("pod_type","1")
        lw_pod_map.put("source_location_name",shipment.source_location_name)
        lw_pod_map.put("dest_location_name",shipment.dest_location_name)
        lw_pod_map.put("servprov_name",shipment.carrier)
        lw_pod_map.put("carrier_id",shipment.carrier_id)
        lw_pod_map.put("pi_no",shipment.pi_no)
        //hss 新增字段
        lw_pod_map.put("business_type",shipment.business_type)
        lw_pod_map.put("order_type",shipment.order_type)
         lw_pod_map.put("project",shipment.project_code)//项目号
        //先取委托书号，再取订舱号
        lw_pod_map.put("booking_no",common.isNullOrEmptyNew(shipment.bl_no)==true?shipment.booking_no:shipment.bl_no)
        var pods=$.queryService.select("tm_lw_pod").eq("pod_no",lw_pod_map.pod_no).findAll("id")
        if(pods.size()>0){
            throw "已存在编号为["+lw_pod_map.pod_no+"]的回单,不能重复录入"
        }
        lw_pod_list.add(lw_pod_map)
        podNumberL.add(shipment.shipment_no)
    })
    if(lw_pod_list.size()>0){
        $.queryService.batchInsert("tm_lw_pod",lw_pod_list)
    }
    if(podNumberL.size()>0){
        //调用生成回单个数方法
        for (var i = 0; i < podNumberL.length; i++) {
          common.updateShipmentPodNumber($, podNumberL[i], null);
        }
    }
}

//运输订单页面-批量调度之后给运单计费
actions.tm_billing_by_or = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("===勾选的运输订单为"+common.toJson(rows))
    var sendList=[];//定义object数组
   try{
        var id_list=common.arrayList()
        rows.forEach(function (row){
            id_list.add(row.id)
        })
        var shipment_list=$.queryService.select("tm_shipment_query").in("order_release_id",id_list).findAll();
        shipment_list.forEach(function (st){
            sendList.push(st);
        })
         //异步调用费率方法
         $.createTaskExecutor('tm_billing_by_or_asyn').execute(sendList);
   } catch(e){
     logger.info("批量调度之后计费失败："+e)
   }

}

/**
 * 批量调度之后异步执行计费任务。
 * @param {*} $
 * @auth hss 20250418
 */
tasks.tm_billing_by_or_asyn = function($, taskContext, args) {
    logger.info("====执行异步定时定时任务=====")
    var shipmentList = common.arrayList();
    var order_base_no_list = new java.util.HashSet()
    for (var i = 0; i < args.length; i++) {
        shipmentList.add(args[i]);
        if(!common.isNullOrEmpty(args[i].order_base_no) && (args[i].execute_bu=='CMBU' || args[i].execute_bu=='MMBU')){
            order_base_no_list.add(args[i].order_base_no)
        }
    }
    //调用计费方法
    common.tm_shipment_billing2($, shipmentList);
    /*//临时方案 线程休眠三秒
    logmsg("===休眠前")
    try {
        Thread.sleep(3000); // 毫秒单位
    } catch (e) {
        logmsg("====线程休眠报错"+e)
    }
    logmsg("===休眠后")
    //推送cms报关接口以及发送邮件
    logmsg("----基础订单号为"+order_base_no_list)
    if(order_base_no_list.size()>0){
        order_base_no_list.forEach(function (order_base_no){
            var push_ob_list=$.queryService.select("tm_order_base_query").eq("order_base_no",order_base_no).findAll()
            push_ob_list.forEach(function (row) {
                var list=common.arrayList()
                //校验必填项
                var necessary=common.tm_check_customs_declaration_info($,row)
                var flag=true
                if (!common.isNullOrEmpty(necessary)){
                    flag=false
                }
                /!*if(row.feedback_status=='已使用台账' || row.feedback_status=='放行' || row.feedback_status=='查验'){
                    flag=false
                }
                //已经推送过的重新调度不再发送接口邮件
                if(row.push_cms!='0'){
                    flag=false
                }*!/

                //校验是否有运单并且生成费用
                list.add(row)
                try {
                    if (flag){
                        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                        var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                        logmsg("----所有的明细为"+common.toJson(ob_lines))
                        var final_list=common.arrayList()
                        ob_lines.forEach(function (obl){
                            if(obl.bg_cms!="1" && obl.feedback_status!='已使用台账' &&  obl.feedback_status!='放行' && obl.feedback_status!='查验'){
                                final_list.add(obl)
                            }
                        })
                        var result=adapterProtocolService.outputs(null, "blInformationSync", final_list);
                        var err_message=JSON.parse(result).ErrorMessage
                        var split_list=err_message.split(";")
                        logmsg("====返回的数量为"+split_list.length)
                        var success_gd_no_list=common.arrayList()
                        for (var i = 0; i < split_list.length; i++) {
                            if(!common.isNullOrEmpty(split_list[i])){
                                split_list[i]=split_list[i].replace(" ","").replaceAll("\\s*","")
                                if(split_list[i].indexOf("成功")>=0){
                                    success_gd_no_list.add(split_list[i].substring(0,split_list[i].indexOf(":")))
                                }
                            }
                        }
                        logmsg("====成功的关单号为"+success_gd_no_list)
                        if(success_gd_no_list.size()>0){
                            //报关同步成功可以发送邮件
                            common.tmSendEmailToGuAndWorkGroup($,list,success_gd_no_list)
                            //然后触发提单柜号信息同步接口
                            try {
                                //调用提单柜号信息同步接口
                                var success_gd_nos=$.queryService.select("tm_order_base_line_query").in("gd_no",success_gd_no_list).findAll()
                                adapterProtocolService.outputs(null, "bl_lot_info_to_cms", success_gd_nos);
                            } catch (e) {
                                logmsg("=====提单柜号信息同步报错"+e)
                            }
                        }

                    }
                } catch (e) {
                    logmsg("====调度之后同步报错为"+e)
                }
            })
        })
    }*/

}

//根据配置表交易路径和条款查询账套
common.get_ac_set_by_trans_path=function ($,transaction_path,factory_trade_terms,terminal_trade_terms,shipment,config_all_list){
    var return_ac_set=null;
    var config_list=common.arrayList()
    config_all_list.forEach(function (config){
        if(transaction_path.indexOf("-TED-TSW-")>=0){
            //出口工厂——TED——TSW——客户
            //config_list=$.queryService.select("md_transaction_path_match_ac_set").eq("transaction_path_type","出口工厂——TED——TSW——客户").eq("terminal_trade_terms",terminal_trade_terms).eq("factory_trade_terms",factory_trade_terms).findAll("trailer_value","ocean_value","ocean_dest_value")
            if(config.transaction_path_type=='出口工厂——TED——TSW——客户' && config.terminal_trade_terms==terminal_trade_terms && config.factory_trade_terms==factory_trade_terms){
                config_list.add(config)
            }
        }else if(transaction_path.indexOf("-TED-")>=0){
            //出口工厂——TED——客户
            //config_list=$.queryService.select("md_transaction_path_match_ac_set").eq("transaction_path_type","出口工厂——TED——客户").eq("terminal_trade_terms",terminal_trade_terms).eq("factory_trade_terms",factory_trade_terms).findAll("trailer_value","ocean_value","ocean_dest_value")
            if(config.transaction_path_type=='出口工厂——TED——客户' && config.terminal_trade_terms==terminal_trade_terms && config.factory_trade_terms==factory_trade_terms){
                config_list.add(config)
            }
        }else{
            //出口工厂——客户
            //config_list=$.queryService.select("md_transaction_path_match_ac_set").eq("transaction_path_type","出口工厂——客户").eq("terminal_trade_terms",terminal_trade_terms).eq("factory_trade_terms",factory_trade_terms).findAll("trailer_value","ocean_value","ocean_dest_value")
            if(config.transaction_path_type=='出口工厂——客户' && config.terminal_trade_terms==terminal_trade_terms && config.factory_trade_terms==factory_trade_terms){
                config_list.add(config)
            }
        }
    })

    logmsg("====查询到配置list为"+common.toJson(config_list))
    logmsg("====运单类型为"+shipment.sp__shipment_type)
    if(config_list.size()>0){
        if(shipment.sp__shipment_type=='2'){
            var trailer_value=config_list[0].trailer_value
            if(trailer_value=='出口工厂'){
                if(config_list[0].transaction_path_type=='出口工厂——TED——TSW——客户'){
                    return_ac_set=transaction_path.substring(0,transaction_path.indexOf("-TED-TSW-"))
                }else if(config_list[0].transaction_path_type=='出口工厂——TED——客户'){
                    return_ac_set=transaction_path.substring(0,transaction_path.indexOf("-TED-"))
                }else{
                    return_ac_set=transaction_path.substring(0,(transaction_path.indexOf("-End")>0?transaction_path.indexOf("-End"):transaction_path.indexOf("-Cu")))
                }
            }else if(trailer_value=='TED'){
                return_ac_set="TED"
            }
        }else if(shipment.sp__shipment_type=='3' || shipment.sp__shipment_type=='5' || shipment.sp__shipment_type=='6' || shipment.sp__shipment_type=='7' ){
            var ocean_value=config_list[0].ocean_value
            if(ocean_value=='出口工厂'){
                if(config_list[0].transaction_path_type=='出口工厂——TED——TSW——客户'){
                    return_ac_set=transaction_path.substring(0,transaction_path.indexOf("-TED-TSW-"))
                }else if(config_list[0].transaction_path_type=='出口工厂——TED——客户'){
                    return_ac_set=transaction_path.substring(0,transaction_path.indexOf("-TED-"))
                }else{
                    return_ac_set=transaction_path.substring(0,(transaction_path.indexOf("-End")>0?transaction_path.indexOf("-End"):transaction_path.indexOf("-Cu")))
                }
            }else if(ocean_value=='TED'){
                return_ac_set="TED"
            }
        }else if(shipment.sp__shipment_type=='4'){
            var ocean_dest_value=config_list[0].ocean_dest_value
            if(ocean_dest_value=='出口工厂'){
                if(config_list[0].transaction_path_type=='出口工厂——TED——TSW——客户'){
                    return_ac_set=transaction_path.substring(0,transaction_path.indexOf("-TED-TSW-"))
                }else if(config_list[0].transaction_path_type=='出口工厂——TED——客户'){
                    return_ac_set=transaction_path.substring(0,transaction_path.indexOf("-TED-"))
                }else{
                    return_ac_set=transaction_path.substring(0,(transaction_path.indexOf("-End")>0?transaction_path.indexOf("-End"):transaction_path.indexOf("-Cu")))
                }
            }else if(ocean_dest_value=='TED'){
                return_ac_set="TED"
            }
        }
    }
    logmsg("---匹配之前的结算公司为"+return_ac_set)

    if(!common.isNullOrEmpty(return_ac_set)){
        return_ac_set = return_ac_set.replace("（", "(")
            .replace("）", ")")
            .replace("　", " ")
            .trim();
        return_ac_set=return_ac_set.replace("(材料-正向)","").replace("(非保税/non bonded)","")
        logmsg("---替换之后的结算公司为"+return_ac_set)
        //特殊账套-(材料-正向)TCZ-THAT-TED-TFH-TJP-customer
        if(return_ac_set.indexOf("-")>=0){
            return_ac_set=return_ac_set.substring(return_ac_set.lastIndexOf("-")+1,return_ac_set.length)
            logmsg("---匹配到的结算公司为"+return_ac_set)
        }
    }
    return common.isNullOrEmpty(return_ac_set)?null:return_ac_set.replace("(材料-正向)","").replace("(非保税/non bonded)","")

}
/*异步获取交易路径接口(弃用)*/
tasks.get_transpath_and_ac_set_task = function ($, taskContext, args) {
    var shipment_list=args[0]
    logmsg("====进来获取交易路径了")
    try {
        //common.get_transpath_and_ac_set($,shipment_list)
    } catch (e) {
        logmsg("获取交易路径报错为"+e)
    }
}
//异步匹配运单明细账套
tasks.spl_match_ac_set_task = function ($, taskContext, args) {
    var shipment_list=args[0]
    logmsg("====进来获取交易路径了")
    var shipment_id_list=common.arrayList()
    shipment_list.forEach(function (shipment){
        if(shipment.order_type.indexOf("国际")>=0){
            shipment_id_list.add(shipment.id)
        }
    })
    if(shipment_id_list.size()>0){
        var sl_list=$.queryService.select("tm_shipment_line_with_sp").in("shipment_id",shipment_id_list).findAll()
        var config_all_list=$.queryService.select("md_transaction_path_match_ac_set").findAll()
        var update_list=common.arrayList()
        var product_list=$.queryService.select("md_product_query").eq("type","靠架").findAll()
        sl_list.forEach(function (line){
            product_list.forEach(function (product){
                if(product.code==line.product_code && !common.isNullOrEmpty(line.gpi)){
                    //是靠架的物料,使用相同gpi下其他的交易路径
                    var sales_route_list=$.queryService.select("tm_shipment_line_with_sp").eq("sp__bl_no",line.sp__bl_no).eq("gpi",line.gpi).isNotNull("sales_route").findAll("sales_route")
                    logmsg("====交易路径结果"+common.toJson(sales_route_list))
                    if(sales_route_list.size()>0){
                        line.sales_route=sales_route_list[0].sales_route
                    }
                }
            })
            if(!common.isNullOrEmpty(line.sales_route)  && !common.isNullOrEmpty(line.out_bond_inco_term)){
                logmsg("===要匹配的明细为"+common.toJson(line))
                //匹配结算公司
                line.ac_set=common.get_ac_set_by_trans_path($,line.sales_route,line.out_bond_inco_term,line.customer_inco_term,line,config_all_list)
                line.ac_set_source="匹配"
                update_list.add(line)
            }
        })
        if(update_list.size()>0){
            logmsg("要更新的运单明细为"+common.toJson(update_list))
            $.queryService.batchUpdate("tm_shipment_line",update_list,"ac_set","ac_set_source");
        }
    }
}
/*国际料件头上匹配结算公司异步*/
tasks.lj_sp_match_ac_set_task = function ($, taskContext, args) {
    var shipment_list=args[0]
    logmsg("====进来获取交易路径了")
    var lj_shipment_list=common.arrayList()
    shipment_list.forEach(function (shipment){
        if(shipment.order_type=='国际料件' && shipment.inco_term && shipment.inco_term.indexOf("C")==0 && (shipment.shipment_type=='4' || shipment.shipment_type=='7')){
            //国际料件C条款
            lj_shipment_list.add(shipment)
        }
    })
    if(lj_shipment_list.size()>0){
        //国际料件C条款匹配账套
        var company_list=$.queryService.select("md_base_data").eq("query_type","DEST_LOC_TO_CLEARING_COMPANY_INTERNAL").isNull("is_active").eq("execute_bu","CMBU").findAll()
        logmsg("-----查到的基础数据为"+common.toJson(company_list))
        lj_shipment_list.forEach(function (ship){
            company_list.forEach(function (company){
                logmsg("====查到的ship"+common.toJson(ship))
                logmsg("====company"+company.sou1)
                if(ship.dest_location_name==company.sou1){
                    $.queryService.createUpdate("tm_shipment").eq("order_release_id",ship.order_release_id).in("shipment_type","3,5,6,7").set("clearing_company",company.des).update()
                }
            })
        })
    }
}


/*
 *运输订单-国内组件批量导入运输订单，进行批量更新
   :托书号、提货地、目的地、运输方式、预计提货时间、车型、备注
 */
actions.tm_cmbu_inland_batch_update_order_zc = function($,namespace, request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行

    for (var i = 0; i < rows.length; i++) {
        var update_map=common.hashMap()
        var row=rows[i].header //头数据
        //国内信息更新
        if(common.isNullOrEmpty(row.early_pickup_date)){
            throw '要求提货时间必填'
        }
        if(common.isNullOrEmpty(row.bl_no)){
            throw '委托书号必填'
        }
        var or_count=$.queryService.select("tm_order_release").eq("order_no",row.order_no).eq("confirm_status","CONFIRMED").count()
        if(or_count>0){
            throw '订单'+row.order_no+'已确认,不能修改'
        }
        //查询提货地点
        if(!common.isNullOrEmpty(row.source_location_name)){
            var location_list=$.queryService.select("md_location_with_contact_query").eq("name",row.source_location_name).findAll();
            if (location_list.size()==0) {
                throw '请输入正确的提货地'
              }
            update_map.put("source_location_country",location_list[0].country)
            update_map.put("source_location_province",location_list[0].province)
            update_map.put("source_location_city",location_list[0].city)
            update_map.put("source_location_district",location_list[0].district)
            update_map.put("source_location_description",location_list[0].description)
            update_map.put("source_location_id",location_list[0].id)
            update_map.put("source_location_name",row.source_location_name)
            update_map.put("source_location_contact_id",location_list[0].contact__id)
            update_map.put("source_location_contact",location_list[0].contact__name)
            update_map.put("source_location_contact_phone",location_list[0].contact__phone)
        }

         //查询目的地
         if(!common.isNullOrEmpty(row.dest_location_name)){
            var location_list=$.queryService.select("md_location_with_contact_query").eq("name",row.dest_location_name).findAll();
            if (location_list.size()==0) {
                 throw '请输入正确的收货地'
              }
            update_map.put("dest_location_country",location_list[0].country)
            update_map.put("dest_location_province",location_list[0].province)
            update_map.put("dest_location_city",location_list[0].city)
            update_map.put("dest_location_district",location_list[0].district)
            update_map.put("dest_location_description",location_list[0].description)
            update_map.put("dest_location_id",location_list[0].id)
            update_map.put("dest_location_name",row.dest_location_name)
            update_map.put("dest_location_contact_id",location_list[0].contact__id)
            update_map.put("dest_location_contact",location_list[0].contact__name)
            update_map.put("dest_location_contact_phone",location_list[0].contact__phone)
         }
         //查询箱型、车型
         if (!common.isNullOrEmpty(row.equipment)) {
            var equipmentData= $.queryService.select("md_equipment_truck_query").eq("name", row.equipment).find();
            if (common.isNullOrEmpty(equipmentData)) {
              throw '请输入正确的车型'
            }
            update_map.put("equipment_id",equipmentData.id)
            update_map.put("equipment",equipmentData.name)
          }

          update_map.put("order_remark",row.order_remark);
          var transportMode;
          if(row.transport_mode_label=="陆运"){
            transportMode="1";
          }else if(row.transport_mode_label=="海运"){
            transportMode="2";
          }else if(row.transport_mode_label=="空运"){
            transportMode="3";
          }else if(row.transport_mode_label=="铁运"){
            transportMode="4";
          }else if(row.transport_mode_label=="其他"){
            transportMode="5";
          }else{
            throw '运输方式错误！'
          }
          update_map.put("transport_mode",transportMode);
          update_map.put("early_pickup_date",row.early_pickup_date)
          update_map.put("bl_no",row.bl_no);
          update_map.put("pi_no",row.pi_no);
          logger.info("row.order_no=========="+row.order_no)
        //循环更新
         $.queryService.createUpdate("tm_order_release").set(update_map).eq("order_no",row.order_no).update();

    }

    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tmOrBatchUpdatePanelSubmit.success")

}

//运输订单-情况费率信息
actions.clear_all_rate_data = function($,namespace, request, response) {
  logger.info("==========clear_all_rate_data========start=======")
  var rows = request.body.selectedRows;

  var orIdList = common.arrayList();
  var order_base_id_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    orIdList.add(rows[i].id)
    order_base_id_list.add(rows[i].order_base_id)
  }
  var update = $.queryService.createUpdate("tm_order_release")
        .in("id", orIdList)
        .set("land_rate_id", null)
        .set("land_rate_name", null)
        .set("land_rate_label", null)
        .set("land_rate_time", null)
        .set("land_rate_name1", null)
        .set("trailer_rate_id", null)
        .set("trailer_rate_name", null)
        .set("trailer_rate_label", null)
        .set("trailer_rate_time", null)
        .set("trailer_rate_name1", null)
        .set("local_charge_rate_id", null)
        .set("local_charge_rate_name", null)
        .set("local_charge_rate_label", null)
        .set("local_charge_rate_time", null)
        .set("local_charge_rate_name1", null)
        .set("ocean_rate_id", null)
        .set("ocean_rate_name", null)
        .set("ocean_rate_label", null)
        .set("ocean_rate_time", null)
        .set("ocean_rate_name1", null)
        .set("ocean_dest_rate_id", null)
        .set("ocean_dest_rate_name", null)
        .set("ocean_dest_rate_label", null)
        .set("ocean_dest_rate_time", null)
    if(order_base_id_list.size()>0){
      //是基础订单生成的 海运承运商使用基础订单上的承运商
      var obs= $.queryService.select("tm_order_base").in("id",order_base_id_list).findAll()
      var baseOrderMap = {};
      for (var j = 0; j < obs.size(); j++) {
          var baseOrder = obs.get(j);
          baseOrderMap[baseOrder.id] = {
              carrier: baseOrder.carrier,
              carrier_id: baseOrder.carrier_id
          };
      }

      // 批量更新订单的承运商信息

      // 遍历订单行，设置对应的承运商信息
      for (var k = 0; k < rows.length; k++) {
          var row = rows[k];
          var baseInfo = baseOrderMap[row.order_base_id];
          if (baseInfo) {
              update.set("carrier", baseInfo.carrier)
                  .set("carrier_id", baseInfo.carrier_id)
                  .set("abroad_carrier_id", null)
                  .set("abroad_carrier", null)
                  .set("tc_carrier", null)
                  .set("tc_carrier_id", null)
          }
      }

  }
    update.update(); // 执行更新操作



    //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  logger.info("==========clear_all_rate_data=========end========")
}

//运输订单-修改船期--打开panel
actions.tmChangeImportOrShippingDateOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  //1、结算单是否被承运商通过的校验
  var orIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    orIdList.add(rows[i].id)
  }
  if (orIdList.length > 0) {
    var checkSeList = $.queryService.select("tm_settlement").in("order_release_id", orIdList).ne("settlement_stage","TRINA.SER_AUDIT").findAll("order_no");
    if (checkSeList.length.length > 0) {
      var set = new java.util.HashSet()
      for (var i = 0; i < checkSeList.length; i++) {
        set.add(checkSeList[i].order_no)
      }
      throw '勾选的订单中['+ set +']存在已被承运商提交的结算单，无法修改船期'
    }
  }
  var row=rows.length==1?rows[0]:common.hashMap(
      "m_vsl_voy",null,
      "f_vsl_voy",null,
      "bl_no",null,
      "booking_no",null,
      "early_pickup_date",null,
      "m_etd",null,
      "actual_sail_time",null,
      "m_eta",null,
      "epo",null,
      "epc",null,
      "destination_port_free_date2",null,
      "f_eta",null,
      "f_etd",null,
      "f_atd",null
  )
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
      'name': 'changeImportOrShippingDatePanel',
      'value': row
  })
  response.appendData(common.arrayList({
      'rawEventName': 'changeImportOrShippingDatePanel.showDialog',
      'rawEventData': 'data'
  }))
}

//运输订单-查看船期修改记录-打开panel
actions.tmImportOrShippingDateLogOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var row=rows[0]
  //构造panel的空数组数据
  var list=$.queryService.select("tm_or_shipping_date_log").eq("order_release_id",row.id).orderBy("insert_date", "DESC").findAll();
  logmsg("===查到的明细为"+common.toJson(list))
  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'tmImportOrShippingDateLogOpenPanel',
    'value': {
        rows: list
    }
  })
  response.appendData(common.arrayList({
    'rawEventName': 'tmImportOrShippingDateLogOpenPanel.showDialog',
    'rawEventData': 'data'
  }))
}


//运输订单--修改船期确认
actions.tmChangeImportOrShippingDatePanelSubmit = function($,namespace, request, response) {
  var aux = request.body.aux;
  var changeShippingDatePanel = aux.changeImportOrShippingDatePanel;
  var rows = aux.rows;
  common.shedule_check_time_by_order($,changeShippingDatePanel)
  //校验勾选数据是否为一条
  if (common.isNullOrEmpty(rows)) {
    throw '请勾选导入的运输订单进行操作';
  }
  if(rows.length>1){
    if (!common.isNullOrEmpty(changeShippingDatePanel.bl_no)){
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].bl_no != rows[0].bl_no) {
          throw '勾选的运输订单中，存在不同的提单号，无法批量更新提单号';
        }
      }
    }
    if (!common.isNullOrEmpty(changeShippingDatePanel.booking_no)){
      for (var i = 0; i < rows.length; i++) {
        if (rows[i].booking_no != rows[0].booking_no) {
          throw '勾选的运输订单中，存在不同的订舱号，无法批量更新订舱号';
        }
      }
    }
  }
  if (rows.length==1){
    if (common.isNullOrEmpty(changeShippingDatePanel.bl_no) && common.isNullOrEmpty(changeShippingDatePanel.booking_no)){
      throw '提单号和托书号/订舱号不能同时为空';
    }
  }

  //构造更新语句
  var update_map = common.hashMap();
  update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy); //船名船次
  update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy); //驳船船名船次
  update_map.put("bl_no",changeShippingDatePanel.bl_no); //提单号
  update_map.put("booking_no",changeShippingDatePanel.booking_no); //托书号/订舱号
  update_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date); //预计提货时间
  update_map.put("m_etd",changeShippingDatePanel.m_etd); //预计开船时间
  update_map.put("m_eta",changeShippingDatePanel.m_eta); //预计到港时间
  // update_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2); //目的港免堆期
  update_map.put("f_etd",changeShippingDatePanel.f_etd); //驳船预计开船时间
  update_map.put("f_eta",changeShippingDatePanel.f_eta); //驳船预计到港时间




  //更新基础订单
  logmsg("=======更新基础数据了========");
  var orIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    orIdList.add(rows[i].id);
  }
  var update = $.queryService.createUpdate("tm_order_release").in("id",orIdList);
  var old_list=$.queryService.select("tm_order_release").in("id",orIdList).findAll()
  for (var key in update_map) {
    if (orIdList.size() > 1) {
      if (!common.isNullOrEmpty(update_map[key])) {
        update.set(key,update_map[key]);
      }
    }else {
      update.set(key,update_map[key]);
    }
  }
  update.update();
  var new_list=$.queryService.select("tm_order_release").in("id",orIdList).findAll()
  var re_push_list=common.arrayList()
  var shipping_date_log_list=common.arrayList()
  old_list.forEach(function (ol) {
    var shipping_date_log_map=common.hashMap()
    shipping_date_log_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy)
    shipping_date_log_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
    shipping_date_log_map.put("bl_no",changeShippingDatePanel.bl_no);
    shipping_date_log_map.put("booking_no",changeShippingDatePanel.booking_no);
    shipping_date_log_map.put("early_pickup_date",changeShippingDatePanel.early_pickup_date);
    shipping_date_log_map.put("etd",changeShippingDatePanel.m_etd);
    shipping_date_log_map.put("eta",changeShippingDatePanel.m_eta);
    // shipping_date_log_map.put("destination_port_free_date2",changeShippingDatePanel.destination_port_free_date2);
    shipping_date_log_map.put("f_etd",changeShippingDatePanel.f_etd);
    shipping_date_log_map.put("f_eta",changeShippingDatePanel.f_eta);
    shipping_date_log_map.put("order_release_id",ol.id);
    shipping_date_log_map.put("data_source","manual");
    var email_change_message=''
    new_list.forEach(function (nl) {
      //判断哪些字段修改,更新对应的是否更新字段的值以及拼接邮件中的更新信息
      if (ol.order_no==nl.order_no){
        //同一单,开始判断
        var map=common.hashMap(
            "m_vsl_voy","船名船次",
            "f_vsl_voy","驳船船名船次",
            "bl_no","提单号",
            "booking_no","托书号/订舱号",
            "early_pickup_date","预计提货时间",
            "m_etd","预计开船时间",
            "m_eta","预计到港时间",
            "f_etd","驳船预计开船时间",
            "f_eta","驳船预计到港时间"
        )
        email_change_message=common.schedule_compare_change($,ol,nl,map,shipping_date_log_map)
        $.queryService.createUpdate("tm_order_release").eq("id",nl.id).set("change_message",email_change_message).update()

        logmsg("===========更新记录为"+email_change_message)
        logmsg("===========更新map为"+common.toJson(update_map))
      }
    })
    shipping_date_log_map.put("change_message",email_change_message);
    if(!common.isNullOrEmpty(email_change_message)){
      shipping_date_log_list.add(shipping_date_log_map)
    }
  })
  var shipment_list=$.queryService.select("tm_shipment").in("order_release_id",orIdList).findAll("id")
  var shipmentIdList = common.arrayList();
  if (shipment_list.length>0){
    //更新运单
    //var update_list=common.arrayList()
    shipment_list.forEach(function (ship) {
      shipmentIdList.add(ship.id)
      var or_update_map = common.hashMap();
      or_update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy);
      or_update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
      or_update_map.put("bl_no",changeShippingDatePanel.bl_no);
      or_update_map.put("booking_no",changeShippingDatePanel.booking_no);
      or_update_map.put("local_etd",changeShippingDatePanel.early_pickup_date);
      or_update_map.put("m_etd",changeShippingDatePanel.m_etd); //预计开船时间
      or_update_map.put("m_eta",changeShippingDatePanel.m_eta); //预计到港时间
      var update = $.queryService.createUpdate("tm_shipment").eq("id",ship.id)
      for (var key in or_update_map) {
          if (rows.length==1){
              update.set(key,or_update_map[key]);
              if(key=='m_etd' || key=='m_eta'){
                  var sp_list=common.arrayList()
                  sp_list.add(ship.id)
                  common.update_in_or_param($,sp_list,key,or_update_map[key])
              }
          }else{
              if (!common.isNullOrEmpty(or_update_map[key])){
                  update.set(key,or_update_map[key]);
                  if(key=='m_etd' || key=='m_eta'){
                      var sp_list=common.arrayList()
                      sp_list.add(ship.id)
                      common.update_in_or_param($,sp_list,key,or_update_map[key])
                  }
              }

          }
      }
      update.update();
    })
  }


  var settlement_list=$.queryService.select("tm_settlement").in("order_release_id",orIdList).findAll("id")
  if (settlement_list.length>0){
    //更新运单
    //var update_list=common.arrayList()
    settlement_list.forEach(function (ship) {
      var or_update_map = common.hashMap();
      or_update_map.put("m_vsl_voy",changeShippingDatePanel.m_vsl_voy);
      or_update_map.put("f_vsl_voy",changeShippingDatePanel.f_vsl_voy);
      or_update_map.put("bl_no",changeShippingDatePanel.bl_no);
      or_update_map.put("booking_no",changeShippingDatePanel.booking_no);
      or_update_map.put("local_etd",changeShippingDatePanel.early_pickup_date);
      or_update_map.put("m_etd",changeShippingDatePanel.m_etd); //预计开船时间
      or_update_map.put("m_eta",changeShippingDatePanel.m_eta); //预计到港时间
      var update = $.queryService.createUpdate("tm_settlement").eq("id",ship.id)
      for (var key in or_update_map) {
          if (rows.length==1){
              update.set(key,or_update_map[key]);
              if(key=='m_etd' || key=='m_eta'){
                  var sp_list=common.arrayList()
                  sp_list.add(ship.id)
                  common.update_in_or_param($,sp_list,key,or_update_map[key])
              }
          }else{
              if (!common.isNullOrEmpty(or_update_map[key])){
                  update.set(key,or_update_map[key]);
                  if(key=='m_etd' || key=='m_eta'){
                      var sp_list=common.arrayList()
                      sp_list.add(ship.id)
                      common.update_in_or_param($,sp_list,key,or_update_map[key])
                  }
              }

          }
      }
      update.update();
    })
  }

  //插入修改记录表
  logmsg("====修改记录表长度"+shipping_date_log_list.length)
  if(shipping_date_log_list.length){
    $.queryService.batchInsert("tm_or_shipping_date_log",shipping_date_log_list);
  }

  // 触发更新eta超过三天预警
  if (shipmentIdList.length > 0) {
    common.tmOverseaEtaChangeEmailSend($,null,null,shipmentIdList);
  }
  //返回信息
  response.code = "none";
  response.message = "修改成功";
}
//支架-国际批量调度之前判断是否D条款且目的段费率为空
actions.order_release_batch_schedule_before = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var header = common.hashMap();//头
    header.is_correct=false
    header.no_trailer_rate=false
    var or_list=common.arrayList()
    var tralier_list=common.arrayList()
    rows.forEach(function (row) {
       if(row.inco_term && row.inco_term.indexOf("D")==0 && common.isNullOrEmpty(row.ocean_dest_rate_id)){
           //存在D条款且目的段费率为空
           header.is_correct=true
           or_list.add(row.order_no)
       }
       if(common.isNullOrEmpty(row.trailer_rate_id)){
            //拖车费率为空
            header.no_trailer_rate=true
            tralier_list.add(row.order_no)
       }
       if(row.inco_term && (row.inco_term.indexOf("C")==0 || row.inco_term.indexOf("D")==0 ) && common.isNullOrEmpty(row.ocean_rate_id)){
            throw "订单号:"+row.order_no+"海运费率不能为空"
       }
    })
    header.or_list=or_list
    header.tralier_list=tralier_list
    //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "d_no_dest_rate",
        value: header
    };
}
//运输订单-发给承运商邮件
actions.or_send_to_carrier = function($,namespace, request, response) {
    logger.info("==========or_send_to_carrier========start=======")
    var rows = request.body.selectedRows;
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.carrier_id=null?"":row.carrier_id
    }));
    map.forEach(function (key,list){
        if(!common.isNullOrEmpty(key)){
            //根据承运商分组
            common.or_send_email_to_carrier($,list)
        }
    })

    //返回信息
    response.code = "none";
    response.message ='发送成功'
}

//运输订单-修改要求提货时间
actions.tm_or_change_early_pickup = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====aux为"+common.toJson(aux))

    var or_id_list = common.arrayList();

    if(common.isNullOrEmpty(aux.early_pickup_date)){
        throw '要求提货时间不能为空'
    }
    for (var i = 0; i < rows.length; i++) {
        or_id_list.add(rows[i].id);
        //国际业务
        if(!common.isNullOrEmpty(rows[i].land_rate_id)){
            var rate= $.queryService.select("tm_basic_rate").eq("id",rows[i].land_rate_id).le('effective_date',aux.early_pickup_date).ge('expiration_date',aux.early_pickup_date).findAll()
            if(rate.size()<=0){
                throw '要修改的时间不在'+rows[i].order_no+"的陆运费率有效期内,请重新勾选费率"
            }
        }
        if(!common.isNullOrEmpty(rows[i].trailer_rate_id)){
            var rate= $.queryService.select("tm_basic_rate").eq("id",rows[i].trailer_rate_id).le('effective_date',aux.early_pickup_date).ge('expiration_date',aux.early_pickup_date).findAll()
            if(rate.size()<=0){
                throw '要修改的时间不在'+rows[i].order_no+"的拖车费率有效期内,请重新勾选费率"
            }
        }
        if(!common.isNullOrEmpty(rows[i].local_charge_rate_id)){
            var rate= $.queryService.select("tm_basic_rate").eq("id",rows[i].local_charge_rate_id).le('effective_date',aux.early_pickup_date).ge('expiration_date',aux.early_pickup_date).findAll()
            if(rate.size()<=0){
                throw '要修改的时间不在'+rows[i].order_no+"的港杂费率有效期内,请重新勾选费率"
            }
        }
    }
    $.queryService.createUpdate("tm_order_release").in("id",or_id_list).set("early_pickup_date",aux.early_pickup_date).update()
    $.queryService.createUpdate("tm_shipment").in("order_release_id",or_id_list).set("early_pickup_date",aux.early_pickup_date).update()
    var push_list=$.queryService.select("tm_shipment").in("order_release_id",or_id_list).in("shipment_type","1,2").findAll()
    if(push_list.size()>0){
        push_list.forEach(function (item){
            if(item.wms_status=='1'){
                throw item.shipment_no+'WMS已开始作业，不能修改要求提货时间，若需要修改，请先在WMS上取消作业'
            }
        })
        //同步wms装车计划
        common.loading_plan_to_wms ($,  push_list, "U");
    }
    response.message='修改成功'
}
//判断是否要更新运单的订阅标识
common.checkUpObSubsribe=function ($,row,shipment_list){
    var count=$.queryService.select("tm_order_base").eq("order_base_no",row.order_base_no).eq("whether_subscribed","1").count()
    if(count>0){
        shipment_list.forEach(function (shipment){
            if(shipment.shipment_type=='3' || shipment.shipment_type=='5' || shipment.shipment_type=='6' || shipment.shipment_type=='7'){
                shipment.whether_subscribed='1'
            }
        })
    }
}