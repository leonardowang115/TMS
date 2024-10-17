function logmsg(msg) {
    common.getLogger("scpapi.js").info(msg);
}
//发运计划同步接口
httpHandlers.deliveryPlanSync = function ($, httpRequest, httpResponse) {
    logmsg("==========deliveryPlanSync====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //构造日志map
    var interface_log_map = common.hashMap();
    //定义校验变量
    var check_map=common.hashMap()
    try {
      // 校验接收的数据的条数
      if (scpapiListIsNullOrEmpty(json_list)) {
        throw '未接收到数据'
      }
      //2、从body中获取字段
      var error=""
      json_list.forEach(function(item){
        item = JSON.parse(item)
        //校验入参数据
          try {
              //转大写处理
              check_delivery_plan_params_to_uppercase(item)
              var sync_identifier = item.sync_identifier;
              var delivery_plan_id = item.line_gid;
              logmsg("=========拼装的map==========" + common.toJson(delivery_plan_map))
              // 校验是否已存在
              var check_list = $.queryService.select("delivery_plan").eq("delivery_plan_gid", 'TRINA.' + delivery_plan_id).findAll();
              if ("I".equals(sync_identifier)) {
                  //必填项、基本数据校验
                  common.check_delivery_plan_params($, item, check_map)
                  var delivery_plan_map = createDeliveryPlanMap(item);
                  // 校验是否存在
                  if (check_list.size() > 0) {
                      throw '行号为' + delivery_plan_id + '的计划已存在;'
                  } else {
                      // 执行插入操作

                      $.queryService.insert("delivery_plan", delivery_plan_map);
                  }
              } else if ("U".equals(sync_identifier)) {
                  //必填项、基本数据校验
                  common.check_delivery_plan_params($, item, check_map)
                  var delivery_plan_map = createDeliveryPlanMap(item);
                  // 校验是否存在
                  if (check_list.size() <= 0) {
                      throw '行号为' + delivery_plan_id + '的计划不存在;'
                  } else if (check_list.size() > 1) {
                      throw '行号为' + delivery_plan_id + '的计划存在多条重复数据'
                  } else if (check_list[0].form_status == 'delete') {
                      throw '行号为' + delivery_plan_id + '的计划已作废'
                  } else {
                      //执行更新操作
                      delivery_plan_map.put("form_status", "updated");
                      delivery_plan_map.put("domain_name", "TRINA");
                      $.queryService.update("delivery_plan", delivery_plan_map)
                      }
                  } else if ("D".equals(sync_identifier)) {
                      var delivery_plan_map=common.hashMap()
                      delivery_plan_map.put("delivery_plan_gid",'TRINA.' + delivery_plan_id)
                      delivery_plan_map.put("delivery_plan_xid",delivery_plan_id)
                      // 校验是否存在
                      if (check_list.size() <= 0) {
                          throw '行号为' + delivery_plan_id + '的计划不存在'
                      } else if (check_list.size() > 1) {
                          throw '行号为' + delivery_plan_id + '的计划存在多条重复数据'
                      } else if (check_list[0].form_status == 'delete') {
                          throw '行号为' + delivery_plan_id + '的计划已作废'
                      } else {
                          //执行删除操作-非物理删除，更新状态为作废，单号更新为作废+单号
                          delivery_plan_map.put("form_status", "delete");
                          $.queryService.update("delivery_plan", delivery_plan_map);
                      }
                  }
              } catch (e) {
                error+=e
              }
          })
          if (!common.isNullOrEmpty(error)){
              throw error
          }
          //构造返回数据
          interface_log_map.put("interface_status","10");	//接口状态-正常
          responseData.setCode("200");
          responseData.setMessageType("success");
          responseData.setMessage("调用成功");
        } catch (e) {
          //构造返回数据
          interface_log_map.put("error_message",e);	//异常信息
          interface_log_map.put("interface_status","20");	//接口状态-异常
          responseData.setCode("500");
          responseData.setMessageType("fail");
          responseData.setMessage(e);
        }

        //插入日志表2
        interface_log_map.put("interface_code","deliveryPlanSync");	//接口代码
        interface_log_map.put("interface_name","发运计划同步接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","SCP");	//外部系统
        interface_log_map.put("interface_way","接收");	//接口方式
        interface_log_map.put("request_data",bodyJson);	//请求报文
        interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
        logmsg("==========deliveryPlanSync====结束====")
        httpResponse.writer.print(common.toJson(responseData));
    }
    httpHandlers.deliveryPlanSync.user = 'TRINA.IT'

//预计物流信息反馈接口select方法
common.get_logistics_information = function($, list) {
    var datas = $.queryService.select("delivery_plan").findAll();
    logmsg("======get_logistics_information======" + datas.length);
    if(datas!=null && datas.size()>0){
        return datas
    }else{
        return null
    }
}
//预计物流信息反馈接口data转化jsonObject方法
common.build_logistics_information_jsonObject = function($,datas){
    logmsg("=======build_logistics_information_jsonObject=======" + datas)
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var spDeliveryPlanLogisticsSaveDTOList = common.arrayList();
        var list=$.queryService.select("delivery_plan_containers").eq("delivery_plan_gid",data.delivery_plan_gid).findAll();
        list.forEach(function(line){
            var c_map = common.hashMap(
                "tmsLogisticsId",line.dp_containers_xid, //发货计划唯一标识
                "box_type",line.container_mode, //箱型
                "box_quantity",line.container_quantity, //箱量
                "latest_cancel_date",line.latest_cancel_date==null?null:common.formatDateTime(line.latest_cancel_date, 'yyyy-MM-dd'), //最晚取消日期
                "latest_release_date",line.latest_release_date==null?null:common.formatDateTime(line.latest_release_date, 'yyyy-MM-dd'), //最晚放货日期
                "latest_packing_date",line.latest_packing_date==null?null:common.formatDateTime(line.latest_packing_date, 'yyyy-MM-dd'), //最晚装箱日期
                "origin_source",line.port_of_load_location_gid, //起运港
                "shipping_company",line.carrier, //船公司
                "etd_barge",line.etd_barge==null?null:common.formatDateTime(line.etd_barge, 'yyyy-MM-dd'), //ETD barge
                "etd_seaport",line.etd_seaport==null?null:common.formatDateTime(line.etd_seaport, 'yyyy-MM-dd'), //ETD seaport
                "eta",line.eta==null?null:common.formatDateTime(line.eta, 'yyyy-MM-dd'), //ETA
                "ft",line.ft, //FT
                "remark",line.remark, //备注
                "bidding_status",line.bidding_status //物流招标状态
            )
            spDeliveryPlanLogisticsSaveDTOList.add(c_map)
        })
        var c_map = common.hashMap(
            "sync_identifier","I",  //同步标识
            "line_gid",data.delivery_plan_gid.substring(6), //发货计划唯一标识
            "spDeliveryPlanLogisticsSaveDTOList",spDeliveryPlanLogisticsSaveDTOList
        )
        json_data.add(c_map)
    })
    var json = common.toJson(json_data)
    // logmsg("====json=======" + json)
    return json;
}
//预计物流信息反馈接口返回数据处理方法
common.logistics_information_return_result = function($,resultData,map){
        logmsg("=====物流信息反馈接口请求参数==========" + resultData);
        logmsg("=====物流信息反馈接口返回数据===============" + map);
        var interface_log_map = common.hashMap();
        if(JSON.parse(map).RESPONSE.RETURN_DATA.statusCodeValue=='200'){
            //调用成功
            interface_log_map.put("interface_status","10");	//接口状态-正常
        }else{
            //调用失败
            interface_log_map.put("error_message",map.msg);	//异常信息
            interface_log_map.put("interface_status","20");	//接口状态-异常
        }
        interface_log_map.put("interface_code","logistics_information_feedback");	//接口代码
        interface_log_map.put("interface_name","预计物流信息反馈接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","SCP");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data",resultData);	//请求报文
        interface_log_map.put("response_data",map);	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
    }

//发货通知同步接口
httpHandlers.shippingAdviceSync = function ($, httpRequest, httpResponse) {
        logmsg("==========shippingAdviceSync====开始====")
        //1、接收body
        var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
        logmsg("=========bodyJson1==========" + bodyJson)
        //bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
        //logmsg("=========bodyJson2==========" + bodyJson)
        var json_list = common.fromJson(bodyJson)
        logmsg("=========json_list==========" + json_list)

        //创建返回数据对象
        var ResponseData = Java.type("logwire.web.service.ResponseData");
        var responseData = new ResponseData();

        var interface_log_map = common.hashMap();
        //定义校验变量
        var check_map=common.hashMap()
        var error=""
        try {
          // 校验接收的数据的条数
          if (scpapiListIsNullOrEmpty(json_list)) {
            throw '未接收到数据'
          }

          var insert_sp_list=common.arrayList()
          var insert_spl_list=common.arrayList()
          //2、从body中获取字段{
                json_list.forEach(function (item) {

                        item = JSON.parse(item)
                        //大写处理
                        check_shipping_advice_params_to_uppercase(item)
                        var sync_identifier = item.sync_identifier
                        if ("D".equals(sync_identifier)) {
                          logmsg("=======取消不校验======")
                        }else {
                          //发货通知数据校验
                          common.check_delivery_advive_params($, item, check_map)
                        }
                        var shipping_advice_id = item.shipping_advice_line_id
                        var shipping_advice_lines = item.lines;
                        logmsg("====校验之后的item"+common.toJson(item))
                        var shipping_advice_map = createShippingAdviceMap($, item);
                        logmsg("=========头数据=========" + shipping_advice_map);
                        var shipping_advice_line_list = createShippingAdviceLinesMap($,shipping_advice_lines, "TRINA." + shipping_advice_id, item.region, item.customer, sync_identifier);
                        logmsg("=========明细数据=========" + common.toJson(shipping_advice_line_list));
                        // 校验是否已存在
                        var check_list = $.queryService.select("shipping_advice").eq("shipping_advice_gid", 'TRINA.' + shipping_advice_id).findAll();
                        logmsg("=========查询数据=========" + common.toJson(check_list));
                        if ("I".equals(sync_identifier)) {
                            // 校验是否存在
                            if (check_list.size() > 0) {
                              if (!_isNullOrEmpty(check_list[0].scp_change_status)) {
                                if (check_list[0].scp_change_status.toString().indexOf('DELETE') >= 0) {
                                  throw '发货通知行id为[' + shipping_advice_id + ']的通知已被删除，无法新增'
                                }else {
                                  throw '发货通知id为[' + shipping_advice_id + ']的通知已存在'
                                }
                              }else {
                                throw '发货通知id为[' + shipping_advice_id + ']的通知已存在'
                              }
                            } else {
                                // 230706 gaoyang 新增时判断明细的同步标识，并去除同步标识为D的数据
                                for (var i = 0; i < shipping_advice_line_list.length; i++) {
                                  if (shipping_advice_line_list[i].lineSyncIdentifier == 'D') {
                                    shipping_advice_line_list.remove(i);
                                    i--;
                                  }
                                }
                                //校验是否存在重复明细
                                var repeat=check_exist_repeat_lot_line($,shipping_advice_line_list,sync_identifier)
                                if (repeat){
                                    throw '发货通知id为' + shipping_advice_id + '的明细存在lot_line_id重复,请检查'
                                }
                                shipping_advice_map.qty=shipping_advice_line_list[0].total_qty
                                shipping_advice_map.ctr=shipping_advice_line_list[0].ctr
                                //$.queryService.insert("shipping_advice", shipping_advice_map);
                                var head_destination_port = '';
                                var head_customer_inco_term_gid = '';
                                var head_inco_term_gid = '';
                                for (var i = 0; i < shipping_advice_line_list.length; i++) {
                                    // 230719 gaoyang 更新头上的目的港、贸易条款信息
                                    if (!_isNullOrEmpty(shipping_advice_line_list[i].destination_port)) {
                                      head_destination_port = shipping_advice_line_list[i].destination_port
                                      shipping_advice_map.put("destination_port",head_destination_port)
                                    }
                                    if (!_isNullOrEmpty(shipping_advice_line_list[i].customer_inco_term_gid)) {
                                      head_customer_inco_term_gid = shipping_advice_line_list[i].customer_inco_term_gid
                                      shipping_advice_map.put("customer_inco_term_gid",head_customer_inco_term_gid)

                                    }
                                    if (!_isNullOrEmpty(shipping_advice_line_list[i].inco_term_gid)) {
                                      head_inco_term_gid = shipping_advice_line_list[i].inco_term_gid
                                      shipping_advice_map.put("customer_inco_term_gid",head_customer_inco_term_gid)

                                    }
                                    shipping_advice_line_list[i].unreleased_qty=shipping_advice_line_list[i].qty
                                    shipping_advice_line_list[i].released_qty=0
                                    if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].pallets)&&!scpStrIsNullOrEmpty(shipping_advice_line_list[i].qty_per_pallet)&&shipping_advice_line_list[i].pallets>0&&shipping_advice_line_list[i].qty_per_pallet>0){
                                        shipping_advice_line_list[i].unreleased_pallets=shipping_advice_line_list[i].pallets
                                        shipping_advice_line_list[i].released_pallets=0
                                    }else{
                                        shipping_advice_line_list[i].unreleased_pallets=0
                                        shipping_advice_line_list[i].released_pallets=0
                                    }
                                    //$.queryService.insert("shipping_advice_line", shipping_advice_line_list[i]);
                                    insert_spl_list.add(shipping_advice_line_list[i])
                                }
                                insert_sp_list.add(shipping_advice_map)
                                // 230719 gaoyang 更新头上的目的港、贸易条款信息
                                //$.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",'TRINA.' + shipping_advice_id).set("destination_port",head_destination_port).set("customer_inco_term_gid",head_customer_inco_term_gid).set("inco_term_gid",head_inco_term_gid).update();
                        }
                    } else if ("U".equals(sync_identifier)) {
                        // 校验是否存在
                        if (check_list.size() <= 0) {
                            throw '发货通知行id为' + shipping_advice_id + '的通知不存在'
                        } else if (check_list.size() > 1) {
                            throw '发货通知行id为' + shipping_advice_id + '的通知多条重复数据'
                        } else if (check_list[0].status == 'delete') {
                            throw '发货通知行id为' + shipping_advice_id + '的通知已作废'
                        }else {
                          var order_base_gid_list = common.arrayList();
                            if (!_isNullOrEmpty(check_list[0].scp_change_status)) {
                              if (check_list[0].scp_change_status.toString().indexOf('DELETE') >= 0) {
                                throw '发货通知行id为[' + shipping_advice_id + ']的通知已被删除，无法更新'
                              }
                            }
                            //执行更新操作
                            var bu_ac_set_check_map = common.hashMap();  //账套对应BU
                            var acset_check_map = common.hashMap();  //库区基础数据
                            var acset_list=$.queryService.select("erp_id").findAll("code")//库区基础数据
                            if(acset_list.length){
                              acset_list.forEach(function (ac) {
                                acset_check_map.put(ac.code,"1")
                              })
                            }
                            var type_check_map = common.hashMap();  //产品类型
                            var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
                            logmsg("============更新之前的头数据为"+common.toJson(shipping_advice_map))
                            logmsg("============更新之前的明细数据为"+common.toJson(shipping_advice_line_list))
                            var exist_list=$.queryService.select("shipping_advice_line").eq("shipping_advice_gid","TRINA."+shipping_advice_id).ne("scp_deleted","Y").findAll();
                            var exist_list_deleted=$.queryService.select("shipping_advice_line").eq("shipping_advice_gid","TRINA."+shipping_advice_id).eq("scp_deleted","Y").findAll();
                            if (exist_list.size() <= 0) {
                              throw "根据发货通知行号["+ shipping_advice_id +"]查询不到发货通知行数据，请联系业务人员处理";
                            }
                            // 230706 gaoyang 改单-重写逻辑-初始化发货通知头改单状态字段值
                            var scp_change_status = 'UPDATED_HEAD'  //表头有更新，柜明细无更新
                            if (exist_list[0].is_orig == '1' || exist_list[0].is_orig == 1) {
                              if(shipping_advice_line_list.length != exist_list.length){
                                  throw '发货通知行id为' + shipping_advice_id + '的通知要更新的明细条数和现有条数不一致，请在内部SO接口更新'
                              }
                              //原始数据行-lot后置情况
                              if ((check_list[0].status == 'partial_released' || check_list[0].status == 'released')&& (parseInt(exist_list[0].total_qty) != parseInt(shipping_advice_line_list[0].total_qty))) {
                                throw '发货通知行号['+ shipping_advice_id +']的总数量不一致'
                              }
                              shipping_advice_line_list[0].shipping_advice_line_gid = exist_list[0].shipping_advice_line_gid;
                              shipping_advice_line_list[0].shipping_advice_line_xid = exist_list[0].shipping_advice_line_xid;
                              shipping_advice_line_list[0].is_scp_update = "1";
                              shipping_advice_line_list[0].unreleased_qty = shipping_advice_line_list[0].qty
                              $.queryService.update("shipping_advice_line", shipping_advice_line_list[0]);

                              scp_change_status = ''; //lot后置情况不更新改单状态
                            }else {
                              //校验是否存在重复明细
                              var repeat=check_exist_repeat_lot_line($,shipping_advice_line_list,sync_identifier)
                              if (repeat){
                                  throw '发货通知id为' + shipping_advice_id + '的明细存在柜信息行号重复,请检查'
                              }
                              // 230706 gaoyang 改单-重写逻辑
                              // 1、明细按照同步标识进行分组
                              var list_i = common.arrayList();
                              var list_d = common.arrayList();
                              var list_u = common.arrayList();
                              // var list_empty = common.arrayList();  //无明细同步标识的数据--SCP第二层可能有更新
                              for (var i = 0; i < shipping_advice_line_list.length; i++) {
                                if (shipping_advice_line_list[i].lineSyncIdentifier == 'I') {
                                  scp_change_status = 'UPDATED_HEAD_LINES';
                                  list_i.add(shipping_advice_line_list[i]);
                                  // 1.1、有明细新增，校验是否已存在
                                  for (var j = 0; j < exist_list.length; j++) {
                                    if ((shipping_advice_line_list[i].shipping_advice_line_gid == exist_list[j].shipping_advice_line_gid) && (shipping_advice_line_list[i].shipping_advice_gid == exist_list[j].shipping_advice_gid)) {
                                      throw '柜信息行ID：[' + shipping_advice_line_list[i].shipping_advice_line_xid + ']已存在，无法新增'
                                    }
                                  }
                                  for (var j = 0; j < exist_list_deleted.length; j++) {
                                    if ((shipping_advice_line_list[i].shipping_advice_line_gid == exist_list_deleted[j].shipping_advice_line_gid) && (shipping_advice_line_list[i].shipping_advice_gid == exist_list_deleted[j].shipping_advice_gid)) {
                                      throw '柜信息行ID：[' + shipping_advice_line_list[i].shipping_advice_line_xid + ']已删除，无法新增'
                                    }
                                  }
                                  // 1.2、插表
                                  shipping_advice_line_list[i].unreleased_qty = shipping_advice_line_list[i].qty
                                  shipping_advice_line_list[i].released_qty = 0
                                  shipping_advice_line_list[i].unreleased_pallets = shipping_advice_line_list[i].pallets
                                  shipping_advice_line_list[i].released_pallets = 0
                                  shipping_advice_line_list[i].is_scp_update = "1"
                                  $.queryService.insert("shipping_advice_line", shipping_advice_line_list[i]);
                                }else if (shipping_advice_line_list[i].lineSyncIdentifier == 'D') {
                                  scp_change_status = 'UPDATED_HEAD_LINES';
                                  list_d.add(shipping_advice_line_list[i].shipping_advice_line_gid);
                                }else if (shipping_advice_line_list[i].lineSyncIdentifier == 'U') {
                                  scp_change_status = 'UPDATED_HEAD_LINES';
                                  list_u.add(shipping_advice_line_list[i]);
                                }else if (_isNullOrEmpty(shipping_advice_line_list[i].lineSyncIdentifier)) {
                                  logmsg("==========无处理==========" + shipping_advice_line_list[i]);
                                  //240319 START GAOYANG 未标记的明细不处理，注释U处理代码
                                  // // 标记为空，直接视作有更新
                                  // scp_change_status = 'UPDATED_HEAD_LINES';
                                  // list_u.add(shipping_advice_line_list[i]);
                                  //240319 END
                                }
                              }
                              logmsg("==========list_i==========" + list_i)
                              logmsg("==========list_d==========" + list_d)
                              logmsg("==========list_u==========" + list_u)
                              // logmsg("==========list_empty==========" + list_empty)
                              // 2、分别处理
                              if (list_d.length > 0) {
                                // 有明细删除，接打上取消标记
                                $.queryService.createUpdate("shipping_advice_line").in("shipping_advice_line_gid",list_d).set("scp_deleted","Y").set("is_scp_update","1").update();
                                var obl_gid = $.queryService.select("order_base_line").in("shipping_advice_line_gid",list_d).findAll("order_base_line_gid","order_base_gid");
                                var ob_gid_list=common.arrayList()
                                if (obl_gid.length > 0) {
                                  var obl_gid_list = common.arrayList();
                                  for (var i = 0; i < obl_gid.length; i++) {
                                    obl_gid_list.add(obl_gid[i].order_base_line_gid);
                                    ob_gid_list.add(obl_gid[i].order_base_gid)
                                  }
                                  order_base_gid_list.addAll(ob_gid_list);
                                  $.queryService.createUpdate("order_base_line").in("order_base_line_gid",obl_gid_list).set("scp_deleted","Y").update();
                                  $.queryService.createUpdate("order_release_line").in("obl_gid",obl_gid_list).set("scp_deleted","Y").update();
                                  $.queryService.createUpdate("shipment_line").in("order_base_line_gid",obl_gid_list).set("scp_deleted","Y").update();
                                  //更新运单明细之后重新调用wms装车计划接口
                                  var shipments=$.queryService.select("shipment_query").in("order_base_gid",ob_gid_list).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
                                  if (shipments.length){
                                      try {
                                          common.resolve_loading_plan_result($, shipments)
                                      } catch (e) {
                                          logmsg("======调用装车计划接口报错"+e)
                                      }
                                  }
                                }
                              }
                              if (list_u.length > 0) {
                                // 有明细更新
                                // a、存在性校验、数量变更校验分组
                                var list_u_qty = common.arrayList();  //有数量变更
                                var list_u_qty_gid = common.arrayList();  //有数量变更
                                var list_u_qty_str = "";  //有数量变更
                                var list_u_no_qty = common.arrayList(); //无数量变更
                                var list_u_no_qty_gid = common.arrayList(); //无数量变更
                                var list_u_no_qty_str = ""; //无数量变更
                                for (var i = 0; i < list_u.length; i++) {
                                  var check_u_exist_flag = false; //存在性校验flag
                                  // 双循环判断存在性校验和数量变更校验
                                  for (var j = 0; j < exist_list.length; j++) {
                                    if ((list_u[i].shipping_advice_line_gid == exist_list[j].shipping_advice_line_gid) && (list_u[i].shipping_advice_gid == exist_list[j].shipping_advice_gid)) {
                                      check_u_exist_flag = true;  //存在则标记为true
                                      if (parseInt(list_u[i].qty) == parseInt(exist_list[j].qty)) {
                                        // 数量未变更，则同步原始发放数量、发放托盘数
                                        list_u[i].unreleased_qty = exist_list[j].unreleased_qty
                                        list_u[i].released_qty = exist_list[j].released_qty
                                        list_u[i].unreleased_pallets = exist_list[j].unreleased_pallets
                                        list_u[i].released_pallets = exist_list[j].released_pallets
                                        list_u[i].is_scp_update = "1"
                                        list_u_no_qty.add(list_u[i]);
                                        list_u_no_qty_gid.add(list_u[i].shipping_advice_line_gid);
                                        if (list_u_no_qty_str == "") {
                                          list_u_no_qty_str = "'" + list_u[i].shipping_advice_line_gid + "'";
                                        }else {
                                          list_u_no_qty_str = list_u_no_qty_str + ",'" + list_u[i].shipping_advice_line_gid + "'";
                                        }
                                      }else {
                                        list_u[i].unreleased_qty = list_u[i].qty
                                        list_u[i].released_qty = 0
                                        list_u[i].unreleased_pallets = list_u[i].pallets
                                        list_u[i].released_pallets = 0
                                        list_u[i].is_scp_update = "1"
                                        list_u_qty.add(list_u[i]);
                                        list_u_qty_gid.add(list_u[i].shipping_advice_line_gid);
                                        if (list_u_qty_str == "") {
                                          list_u_qty_str = "'" + list_u[i].shipping_advice_line_gid + "'";
                                        }else {
                                          list_u_qty_str = list_u_qty_str + ",'" + list_u[i].shipping_advice_line_gid + "'";
                                        }
                                      }
                                      break;
                                    }
                                  }
                                  for (var j = 0; j < exist_list_deleted.length; j++) {
                                    if ((list_u[i].shipping_advice_line_gid == exist_list_deleted[j].shipping_advice_line_gid) && (list_u[i].shipping_advice_gid == exist_list_deleted[j].shipping_advice_gid)) {
                                      throw '柜信息行ID：[' + list_u[i].shipping_advice_line_xid + ']已删除，无法更新'
                                    }
                                  }
                                  if (!check_u_exist_flag) {
                                    //匹配不到原明细数据，则报错
                                    throw '根据柜信息行ID：[' + list_u[i].shipping_advice_line_xid + ']匹配不到原明细数据，无法更新，请调整为新增或删除'
                                  }

                                }
                                logmsg("list_u_qty================" + list_u_qty);
                                logmsg("list_u_no_qty================" + list_u_no_qty);
                                // b、无数量变更--直接更新并更新后续单据
                                if (list_u_no_qty.length > 0) {
                                  //240319 START GAOYANG 插入中间表数据，做后续批处理
                                  var delete_shipping_advice_line_api_sql1 = "delete from tri_shipping_advice_line_api where shipping_advice_line_gid in ("+ list_u_no_qty_str +")";
                                  logmsg("========delete_shipping_advice_line_api_sql1=========" + delete_shipping_advice_line_api_sql1);
                                  $.queryService.jdbcTemplate.update(delete_shipping_advice_line_api_sql1);
                                  $.queryService.batchInsert("shipping_advice_line_api", list_u_no_qty);
                                  // for (var i = 0; i < list_u_no_qty.length; i++) {
                                  //   $.queryService.delete("shipping_advice_line",list_u_no_qty[i].shipping_advice_line_gid);
                                  // }
                                  // $.queryService.batchUpdate("shipping_advice_line",list_u_no_qty);
                                  var delete_shipping_advice_line_sql1 = "delete from tri_shipping_advice_line where shipping_advice_line_gid in ("+ list_u_no_qty_str +")";
                                  logmsg("========delete_shipping_advice_line_sql1=========" + delete_shipping_advice_line_sql1);
                                  $.queryService.jdbcTemplate.update(delete_shipping_advice_line_sql1);
                                  //240319 END
                                  $.queryService.batchInsert("shipping_advice_line",list_u_no_qty);
                                  // 同步后续单据--OBL/ORL/SML
                                  var obl_update = getOblUpdateField();
                                  // var orl_update = getOrlUpdateField();
                                  var sml_update = getSmlUpdateField();
                                  //存放发货通知明细行号
                                  var sal_gids=common.arrayList()
                                  for (var i = 0; i < list_u_no_qty.length; i++) {
                                    var newSdlLine = list_u_no_qty[i];
                                    sal_gids.add(newSdlLine.shipping_advice_line_gid)
                                    // 处理基础订单及明细
                                    var oblUpdateSrvice = $.queryService.createUpdate("order_base_line").eq("shipping_advice_line_gid",newSdlLine.shipping_advice_line_gid)
                                    oblUpdateSrvice.set("scp_deleted","U")
                                    for (var j = 0; j < obl_update.length; j++) {
                                      var oblColumn = obl_update[j];
                                      var oblValue = newSdlLine.get(oblColumn);
                                      if (oblColumn == 'ac_set') {
                                        if (shipping_advice_map.order_type != '海外料件' && shipping_advice_map.order_type != '海外组件') {
                                          var index=common.isNullOrEmpty(newSdlLine.gpi_no)?-1:newSdlLine.gpi_no.indexOf("-")
                                          if (index>0){
                                            var ac_set=newSdlLine.gpi_no.substring(0,index)
                                            if (!common.isNullOrEmpty(acset_check_map.get(ac_set))){
                                              oblValue = ac_set //账套
                                              //240319 START GAOYANG 账套对应BU增加checkMap，减少查询次数
                                              if (!common.isNullOrEmpty(bu_ac_set_check_map.get(ac_set))) {
                                                var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll();
                                                if (bu_check_list.length){
                                                  oblUpdateSrvice.set("bu",bu_check_list[0].sou1) //BU
                                                  bu_ac_set_check_map.put(ac_set,bu_check_list[0].sou1);
                                                }else {
                                                  oblUpdateSrvice.set("bu",null)
                                                  bu_ac_set_check_map.put(ac_set,null);
                                                }
                                              }else {
                                                oblUpdateSrvice.set("bu",bu_ac_set_check_map.get(ac_set))
                                              }
                                              //240319 END
                                            }else{
                                              oblValue = null //账套
                                              oblUpdateSrvice.set("bu",null)
                                            }
                                          }else{
                                            oblValue = null //账套
                                            oblUpdateSrvice.set("bu",null)
                                          }
                                        }
                                      }else if (oblColumn == 'item_type') {
                                        if (!type_check_map.get(newSdlLine.type)) {
                                          var zjlj_list= $.queryService.select("item_query").eq("packaged_item_xid",newSdlLine.type).findAll("item__attribute1")
                                          if (zjlj_list.length && zjlj_list[0].item__attribute1=='组件'){
                                            type_check_map.put(newSdlLine.type,"组件")
                                            oblValue = "组件" //产品-产品类型
                                          }else{
                                            type_check_map.put(newSdlLine.type,"料件")
                                            oblValue = "料件" //产品-产品类型
                                          }
                                        }else {
                                          oblValue = type_check_map.get(newSdlLine.type) //产品-产品类型
                                        }
                                      }else if (oblColumn == 'port_of_dis_location_gid') {
                                        oblValue = newSdlLine.destination_port_gid
                                      }else if (oblColumn == 'source_location_gid') {
                                        oblValue = newSdlLine.reservoir_area_gid
                                        // 库区gid是否存在，存在则记录地点信息，并发放至基础订单
                                        if (!_isNullOrEmpty(oblValue)) {
                                          if (_isNullOrEmpty(location_map[oblValue])) {
                                            var location_check_list = $.queryService.select("location").eq("location_gid",oblValue).eq("is_active","Y").findAll();
                                            if (location_check_list.size() > 0) {
                                              location_map[oblValue] = location_check_list[0];
                                            }
                                          }
                                          if(!common.isNullOrEmpty(location_map[oblValue])){
                                            oblUpdateSrvice.set("source_contacts",location_map[oblValue].attribute2);  //发货联系人
                                            oblUpdateSrvice.set("source_tel",location_map[oblValue].attribute3);  //发货联系方式
                                            oblUpdateSrvice.set("source_province",location_map[oblValue].province);  //发货省份
                                            oblUpdateSrvice.set("source_city",location_map[oblValue].city);  //发货城市
                                            oblUpdateSrvice.set("source_destination",location_map[oblValue].description);  //发货详细地址
                                          }
                                        }
                                      }else if (oblColumn == 'dest_location_gid') {
                                        // 如果目的地不存在，则匹配
                                        if (_isNullOrEmpty(oblValue)) {
                                          /*if (!_isNullOrEmpty(newSdlLine.receiving_province)) {
                                            if (newSdlLine.receiving_province.length >= 6) {
                                              throw '收货省份过长'
                                            }
                                          }*/
                                          var line_dest_location_gid = common.get_dest_location_gid($,newSdlLine.sign,newSdlLine.tel,newSdlLine.destination,customer,newSdlLine.receiving_province,newSdlLine.receiving_city);
                                          logmsg("========line_dest_location_gid=======" + line_dest_location_gid);
                                          oblValue = line_dest_location_gid;
                                        }
                                        if (!_isNullOrEmpty(oblValue)) {
                                          if (_isNullOrEmpty(location_map[oblValue])) {
                                            var location_check_list = $.queryService.select("location").eq("location_gid",oblValue).findAll();
                                            logmsg("========location_check_list=======" + location_check_list);
                                            if (location_check_list.size() > 0) {
                                              location_map[oblValue] = location_check_list[0];
                                              // 若目的地失效，则更改为有效
                                              if (location_check_list[0].is_active != 'Y') {
                                                throw '运输地点:['+ location_check_list[0].location_xid +']，已失效，请处理后再发放'
                                              }
                                            }else {
                                              throw '运输地点:['+ oblValue +']，已被删除，请处理后再发放'
                                            }
                                          }
                                          oblUpdateSrvice.set("dest_contacts",location_map[oblValue].attribute2);  //收货联系人
                                          oblUpdateSrvice.set("dest_tel",location_map[oblValue].attribute3);  //收货联系方式
                                          oblUpdateSrvice.set("receiving_province",location_map[oblValue].province);  //收货省份
                                          oblUpdateSrvice.set("receiving_city",location_map[oblValue].city);  //收货城市
                                          oblUpdateSrvice.set("destination",location_map[oblValue].description);  //收货详细地址
                                        }
                                      }
                                      oblUpdateSrvice.set(oblColumn,oblValue)
                                    }
                                    oblUpdateSrvice.update();
                                    //240319 START GAOYANG 无数量变更的后续单据更新，更改为批处理，放置循环后
                                    // // 更新免费片数和总功率
                                    // var update_free_obl_sql = "update tri_order_base_line set free_qty = "+ newSdlLine.free_qty +" where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"' and is_free_qty = '1'";
                                    // logmsg("==========update_free_obl_sql==========" + update_free_obl_sql);
                                    // $.queryService.jdbcTemplate.update(update_free_obl_sql)
                                    // 更新obl/ob总功率
                                    // var update_totalmw_obl_sql = "update tri_order_base_line set total_w = power*qty where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"'";
                                    // logmsg("==========update_totalmw_obl_sql==========" + update_totalmw_obl_sql);
                                    // $.queryService.jdbcTemplate.update(update_totalmw_obl_sql)
                                    // var update_totalmw_ob_sql = "update tri_order_base ob set ob.free_qty = (select sum(free_qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.power = (select sum(total_w) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.total_mw = (select sum(total_w)/1000000 from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.qty = (select sum(qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.pallets = (select sum(pallets) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y') where ob.order_base_gid in (select order_base_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')";
                                    // logmsg("==========update_totalmw_ob_sql==========" + update_totalmw_ob_sql);
                                    // $.queryService.jdbcTemplate.update(update_totalmw_ob_sql)

                                    // var packaged_item_gid_sql = "select packaged_item_gid from packaged_item where packaged_item_xid =upper('"+ newSdlLine.type +"')";
                                    // logmsg("====fahuotongzhi-tongbu===packaged_item_gid_sql====" + packaged_item_gid_sql);
                                    // var list = $.jdbcTemplate.queryForList(packaged_item_gid_sql);
                                    // var packaged_item_gid = '';
                                    // if (list.size() > 0) {
                                    //   packaged_item_gid = list[0].packaged_item_gid;
                                    // }
                                    // // 处理运输订单及明细
                                    // var orlUpdateServiceSql = "update order_release_line set INITIAL_ITEM_GID = '"+ packaged_item_gid +"', PACKAGED_ITEM_GID = '"+ packaged_item_gid +"', ATTRIBUTE3 = '"+ newSdlLine.lot_no +"', ATTRIBUTE5 = '"+ newSdlLine.power +"', put_away_zone = '"+ newSdlLine.reservoir_area +"', scp_deleted = 'U' where OBL_GID in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')"
                                    // logmsg("====fahuotongzhi-tongbu===orlUpdateServiceSql====" + orlUpdateServiceSql);
                                    // $.queryService.jdbcTemplate.update(orlUpdateServiceSql)
                                    // // 更新免费片数
                                    // var orlFreeUpdateServiceSql = "update order_release_line set free_qty = "+ newSdlLine.free_qty +" where obl_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"') and is_free_qty = '1'"
                                    // logmsg("====fahuotongzhi-tongbu===orlFreeUpdateServiceSql====" + orlFreeUpdateServiceSql);
                                    // $.queryService.jdbcTemplate.update(orlFreeUpdateServiceSql)

                                    // // 处理运单及明细
                                    // var smlUpdateServiceSql = "update tri_shipment_line set packaged_item_gid = '"+ packaged_item_gid +"', packaged_item_xid = '"+ newSdlLine.type +"', lot_no = '"+ newSdlLine.lot_no +"', power = '"+ newSdlLine.power +"', current_grading = '"+ newSdlLine.current_grading +"', so = '"+ newSdlLine.so +"', so_line_no = '"+ newSdlLine.so_line_no +"', gpi_no = '"+ newSdlLine.gpi_no +"', customer_pi_number = '"+ newSdlLine.customer_pi_number +"', put_away_zone = '"+ newSdlLine.reservoir_area +"', scp_deleted = 'U' where order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')"
                                    // logmsg("====fahuotongzhi-tongbu===smlUpdateServiceSql====" + smlUpdateServiceSql);
                                    // $.queryService.jdbcTemplate.update(smlUpdateServiceSql)
                                    // 更新运单明细-始发地信息
                                    if (!_isNullOrEmpty(newSdlLine.reservoir_area_gid)) {
                                      var smlSourUpdateServiceSql = "update tri_shipment_line sml set sml.source_location_gid = '"+ newSdlLine.reservoir_area_gid +"' where sml.order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"') and exists(select 'Y' from shipment where shipment_gid = sml.shipment_gid and attribute_number4 in (1,2))"
                                      logmsg("====fahuotongzhi-tongbu===smlSourUpdateServiceSql====" + smlSourUpdateServiceSql);
                                      $.queryService.jdbcTemplate.update(smlSourUpdateServiceSql)
                                    }
                                    // // 更新免费片数
                                    // var smlFreeUpdateServiceSql = "update tri_shipment_line sml set sml.free_qty = (select free_qty from order_release_line where obl_gid = sml.order_base_line_gid and order_release_gid = (select order_release_gid from order_movement where shipment_gid = sml.shipment_gid) and scp_deleted <> 'Y') where sml.order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')"
                                    // logmsg("====fahuotongzhi-tongbu===smlFreeUpdateServiceSql====" + smlFreeUpdateServiceSql);
                                    // $.queryService.jdbcTemplate.update(smlFreeUpdateServiceSql)
                                    //240319 END
                                  }
                                  //240319 START GAOYANG 批处理上方循环内更新语句
                                  // 更新免费片数和总功率
                                  var batch_update_free_obl_sql = "update tri_order_base_line a set a.free_qty = (select b.free_qty from tri_shipping_advice_line_api b where a.shipping_advice_line_gid = b.shipping_advice_line_gid and rownum < 2) where a.is_free_qty = '1' and a.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and EXISTS (SELECT 1 FROM tri_shipping_advice_line_api b WHERE b.shipping_advice_line_gid = a.shipping_advice_line_gid)";
                                  logmsg("==========batch_update_free_obl_sql==========" + batch_update_free_obl_sql);
                                  $.queryService.jdbcTemplate.update(batch_update_free_obl_sql)
                                  // 更新obl/ob总功率
                                  var batch_update_totalmw_obl_sql = "update tri_order_base_line set total_w = power*qty where shipping_advice_line_gid in ("+ list_u_no_qty_str +")";
                                  logmsg("==========batch_update_totalmw_obl_sql==========" + batch_update_totalmw_obl_sql);
                                  $.queryService.jdbcTemplate.update(batch_update_totalmw_obl_sql)
                                  var batch_update_totalmw_ob_sql = "update tri_order_base ob set ob.free_qty = (select sum(free_qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.power = (select sum(total_w) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.total_mw = (select sum(total_w)/1000000 from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.qty = (select sum(qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.pallets = (select sum(pallets) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y') where ob.order_base_gid in (select order_base_gid from tri_order_base_line where shipping_advice_line_gid in ("+ list_u_no_qty_str +"))";
                                  logmsg("==========batch_update_totalmw_ob_sql==========" + batch_update_totalmw_ob_sql);
                                  $.queryService.jdbcTemplate.update(batch_update_totalmw_ob_sql)
                                  // 处理运输订单及明细
                                  // var batch_orlUpdateServiceSql = "merge into order_release_line a using (select d.packaged_item_gid,b.lot_no,b.reservoir_area,b.power,'U' as scp_deleted,c.order_base_line_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) t on (t.order_base_line_gid = a.obl_gid and a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +"))) when matched then update set a.INITIAL_ITEM_GID = t.packaged_item_gid,a.PACKAGED_ITEM_GID = t.packaged_item_gid,a.ATTRIBUTE3 = t.lot_no,a.ATTRIBUTE5 = t.power,a.put_away_zone = t.reservoir_area,a.scp_deleted = t.scp_deleted"
                                  // logmsg("====fahuotongzhi-tongbu===batch_orlUpdateServiceSql====" + batch_orlUpdateServiceSql);
                                  // $.queryService.jdbcTemplate.update(batch_orlUpdateServiceSql)
                                  var batch_orlUpdateServiceSql = "update order_release_line a set a.scp_deleted = 'U',"+
                                  "a.INITIAL_ITEM_GID = (select d.packaged_item_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                                  "a.PACKAGED_ITEM_GID = (select d.packaged_item_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                                  "a.ATTRIBUTE3 = (select b.lot_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                                  "a.ATTRIBUTE5 = (select b.power from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                                  "a.put_away_zone = (select b.reservoir_area from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"+
                                  " where a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"
                                  logmsg("====fahuotongzhi-tongbu===batch_orlUpdateServiceSql====" + batch_orlUpdateServiceSql);
                                  $.queryService.jdbcTemplate.update(batch_orlUpdateServiceSql)
                                  // 更新免费片数
                                  // var batch_orlFreeUpdateServiceSql = "merge into order_release_line a using (select b.free_qty,c.order_base_line_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) t on (t.order_base_line_gid = a.obl_gid and a.is_free_qty = '1' and a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +"))) when matched then update set a.free_qty = t.free_qty"
                                  // logmsg("====fahuotongzhi-tongbu===batch_orlFreeUpdateServiceSql====" + batch_orlFreeUpdateServiceSql);
                                  // $.queryService.jdbcTemplate.update(batch_orlFreeUpdateServiceSql)
                                  var batch_orlFreeUpdateServiceSql = "update order_release_line a set"+
                                  " a.free_qty = (select b.free_qty from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"+
                                  " where a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"
                                  logmsg("====fahuotongzhi-tongbu===batch_orlFreeUpdateServiceSql====" + batch_orlFreeUpdateServiceSql);
                                  $.queryService.jdbcTemplate.update(batch_orlFreeUpdateServiceSql)
                                  // 处理运单及明细
                                  // var batch_smlUpdateServiceSql = "merge into tri_shipment_line a using (select d.packaged_item_gid,b.type,b.lot_no,b.reservoir_area,b.power,b.current_grading,b.so,b.so_line_no,b.gpi_no,b.customer_pi_number,'U' as scp_deleted,c.order_base_line_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) t on (t.order_base_line_gid = a.order_base_line_gid and a.order_base_line_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +"))) when matched then update set a.packaged_item_gid = t.packaged_item_gid,a.packaged_item_xid = t.type,a.lot_no = t.lot_no,a.power = t.power,a.current_grading = t.current_grading,a.so = t.so,a.so_line_no = t.so_line_no,a.gpi_no = t.gpi_no,a.customer_pi_number = t.customer_pi_number,a.put_away_zone = t.reservoir_area,a.scp_deleted = t.scp_deleted"
                                  // logmsg("====fahuotongzhi-tongbu===batch_smlUpdateServiceSql====" + batch_smlUpdateServiceSql);
                                  // $.queryService.jdbcTemplate.update(batch_smlUpdateServiceSql)
                                  var batch_smlUpdateServiceSql = "update tri_shipment_line a set "+
                                  " a.packaged_item_gid = (select d.packaged_item_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.packaged_item_xid = (select b.type from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.lot_no = (select b.lot_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.power = (select b.power from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.current_grading = (select b.current_grading from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.so = (select b.so from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.so_line_no = (select b.so_line_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.gpi_no = (select b.gpi_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.customer_pi_number = (select b.customer_pi_number from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.put_away_zone = (select b.reservoir_area from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                                  " a.scp_deleted = 'U'"+
                                  " where a.order_base_line_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid)"
                                  logmsg("====fahuotongzhi-tongbu===batch_smlUpdateServiceSql====" + batch_smlUpdateServiceSql);
                                  $.queryService.jdbcTemplate.update(batch_smlUpdateServiceSql)
                                  // 更新免费片数
                                  var batch_smlFreeUpdateServiceSql = "update tri_shipment_line sml set sml.free_qty = (select free_qty from order_release_line where obl_gid = sml.order_base_line_gid and order_release_gid = (select order_release_gid from order_movement where shipment_gid = sml.shipment_gid) and scp_deleted <> 'Y') where sml.order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid in ("+ list_u_no_qty_str +"))"
                                  logmsg("====fahuotongzhi-tongbu===batch_smlFreeUpdateServiceSql====" + batch_smlFreeUpdateServiceSql);
                                  $.queryService.jdbcTemplate.update(batch_smlFreeUpdateServiceSql)
                                  //240319 END

                                  //使用发货通知明细行号查询对应的基础订单号
                                  if (sal_gids.length){
                                      var ob_gids=$.queryService.select("order_base_line").in("shipping_advice_line_gid",sal_gids).findAll("order_base_gid")
                                      if(ob_gids.length){
                                          var ob_gid_list=common.arrayList()
                                          ob_gids.forEach(function (ob) {
                                              ob_gid_list.add(ob.order_base_gid)
                                          })
                                          order_base_gid_list.addAll(ob_gid_list);
                                          //使用对应的基础订单号查询对应的运单信息
                                          var shipments= $.queryService.select("shipment_query").in("order_base_gid",ob_gid_list).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
                                          if (shipments.length){
                                              //重新调用装车计划接口
                                              common.resolve_loading_plan_result($,shipments)
                                          }
                                      }
                                  }
                                }
                                // c、有数量变更--原单据打上删除标记，柜信息行id更新为取消+原id，并更新后续单据的关联id和打上删除标记；新增插表
                                if (list_u_qty.length > 0) {
                                  var sal_gids=common.arrayList()
                                  var updateListUQtySdlGidStr = ''
                                  for (var i = 0; i < list_u_qty.length; i++) {
                                    sal_gids.add(list_u_qty[i].shipping_advice_line_gid)
                                    if (updateListUQtySdlGidStr == '') {
                                      updateListUQtySdlGidStr = "'" + list_u_qty[i].shipping_advice_line_gid + "'";
                                    }else {
                                      updateListUQtySdlGidStr = updateListUQtySdlGidStr + ",'" + list_u_qty[i].shipping_advice_line_gid + "'";
                                    }
                                    var shipping_advice_line_xid_delete_id=$.businessNumberService.generateByCode("shipping_advice_line_xid_delete")
                                    var deleteListUQtySql = "update tri_shipping_advice_line set shipping_advice_line_gid = 'TRINA.作废"+ shipping_advice_line_xid_delete_id + '-' + list_u_qty[i].shipping_advice_line_xid +"',shipping_advice_line_xid = '作废"+ shipping_advice_line_xid_delete_id + '-' + list_u_qty[i].shipping_advice_line_xid +"' where shipping_advice_line_gid = 'TRINA.作废"+ list_u_qty[i].shipping_advice_line_xid +"'"
                                    logmsg("====fahuotongzhi-tongbu===deleteListUQtySql====" + deleteListUQtySql);
                                    $.queryService.jdbcTemplate.update(deleteListUQtySql)
                                    var deleteListUQtyOblSql = "update tri_order_base_line set shipping_advice_line_gid = 'TRINA.作废"+ shipping_advice_line_xid_delete_id + '-' + list_u_qty[i].shipping_advice_line_xid +"' where shipping_advice_line_gid = 'TRINA.作废"+ list_u_qty[i].shipping_advice_line_xid +"'"
                                    logmsg("====fahuotongzhi-tongbu===deleteListUQtyOblSql====" + deleteListUQtyOblSql);
                                    $.queryService.jdbcTemplate.update(deleteListUQtyOblSql)
                                  }
                                  var updateListUQtySmlSql = "update tri_shipment_line set scp_deleted = 'Y' where order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +"))";
                                  var updateListUQtyOrlSql = "update order_release_line set scp_deleted = 'Y' where OBL_GID in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +"))";
                                  var updateListUQtyOblSql = "update tri_order_base_line set scp_deleted = 'Y',shipping_advice_line_gid = 'TRINA.作废'||replace(shipping_advice_line_gid,'TRINA.') where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +")";
                                  var updateListUQtySql = "update tri_shipping_advice_line set shipping_advice_line_gid = 'TRINA.作废'||shipping_advice_line_xid,shipping_advice_line_xid = '作废'||shipping_advice_line_xid,scp_deleted = 'Y' where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +")"
                                  logmsg("====fahuotongzhi-tongbu===updateListUQtySmlSql====" + updateListUQtySmlSql);
                                  logmsg("====fahuotongzhi-tongbu===updateListUQtyOrlSql====" + updateListUQtyOrlSql);
                                  logmsg("====fahuotongzhi-tongbu===updateListUQtyOblSql====" + updateListUQtyOblSql);
                                  logmsg("====fahuotongzhi-tongbu===updateListUQtySql====" + updateListUQtySql);
                                  $.queryService.jdbcTemplate.update(updateListUQtySmlSql)
                                  $.queryService.jdbcTemplate.update(updateListUQtyOrlSql)
                                  $.queryService.jdbcTemplate.update(updateListUQtyOblSql)
                                  $.queryService.jdbcTemplate.update(updateListUQtySql)

                                  for (var i = 0; i < list_u_qty.length; i++) {
                                    $.queryService.insert("shipping_advice_line", list_u_qty[i]);
                                  }
                                  //使用发货通知明细行号查询对应的基础订单号
                                  if (sal_gids.length){
                                        var ob_gids=$.queryService.select("order_base_line").in("shipping_advice_line_gid",sal_gids).findAll("order_base_gid")
                                        if(ob_gids.length){
                                            var ob_gid_list=common.arrayList()
                                            ob_gids.forEach(function (ob) {
                                                ob_gid_list.add(ob.order_base_gid)
                                            })
                                            order_base_gid_list.addAll(ob_gid_list);
                                            //使用对应的基础订单号查询对应的运单信息
                                            var shipments= $.queryService.select("shipment_query").in("order_base_gid",ob_gid_list).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
                                            if (shipments.length){
                                                //重新调用装车计划接口
                                                common.resolve_loading_plan_result($,shipments)
                                            }
                                        }
                                    }
                                }
                              }

                              //原逻辑
                              // if(shipping_advice_line_list.length != exist_list.length){
                              //   if (check_list[0].status == 'partial_released' || check_list[0].status == 'released') {
                              //     throw '发货通知行id为' + shipping_advice_id + '的通知已发放，且要更新的明细条数和现有条数不一致，请联系业务人员取消发放'
                              //   }else {
                              //     // 删除后重新插入
                              //     $.queryService.delete("shipping_advice_line").eq("shipping_advice_gid","TRINA."+shipping_advice_id).execute();
                              //     for (var i = 0; i < shipping_advice_line_list.length; i++) {
                              //         shipping_advice_line_list[i].unreleased_qty=shipping_advice_line_list[i].qty
                              //         shipping_advice_line_list[i].released_qty=0
                              //         if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].pallets)&&!scpStrIsNullOrEmpty(shipping_advice_line_list[i].qty_per_pallet)&&shipping_advice_line_list[i].pallets>0&&shipping_advice_line_list[i].qty_per_pallet>0){
                              //             shipping_advice_line_list[i].unreleased_pallets=shipping_advice_line_list[i].pallets
                              //             shipping_advice_line_list[i].released_pallets=0
                              //         }else{
                              //             shipping_advice_line_list[i].unreleased_pallets=0
                              //             shipping_advice_line_list[i].released_pallets=0
                              //         }
                              //         $.queryService.insert("shipping_advice_line", shipping_advice_line_list[i]);
                              //     }
                              //   }
                              // }else {
                              //   // 数量一致，需要判断是否有新增删除行的情况
                              //   var delete_check_count = 0
                              //   for (var i = 0; i < shipping_advice_line_list.length; i++) {
                              //     for (var j = 0; j < exist_list.length; j++) {
                              //       if (exist_list[j].shipping_advice_line_gid == shipping_advice_line_list[i].shipping_advice_line_gid) {
                              //         delete_check_count++;
                              //       }
                              //     }
                              //   }
                              //   if (delete_check_count != exist_list.length) {
                              //     //有新增删除的情况--删除新增
                              //     if (check_list[0].status == 'partial_released' || check_list[0].status == 'released') {
                              //       throw '发货通知行id为' + shipping_advice_id + '的通知已发放，且要更新的明细中的柜信息行号有变更，请联系业务人员取消发放'
                              //     }else {
                              //       // 删除后重新插入
                              //       $.queryService.delete("shipping_advice_line").eq("shipping_advice_gid","TRINA."+shipping_advice_id).execute();
                              //       for (var i = 0; i < shipping_advice_line_list.length; i++) {
                              //           shipping_advice_line_list[i].unreleased_qty=shipping_advice_line_list[i].qty
                              //           shipping_advice_line_list[i].released_qty=0
                              //           if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].pallets)&&!scpStrIsNullOrEmpty(shipping_advice_line_list[i].qty_per_pallet)&&shipping_advice_line_list[i].pallets>0&&shipping_advice_line_list[i].qty_per_pallet>0){
                              //               shipping_advice_line_list[i].unreleased_pallets=shipping_advice_line_list[i].pallets
                              //               shipping_advice_line_list[i].released_pallets=0
                              //           }else{
                              //               shipping_advice_line_list[i].unreleased_pallets=0
                              //               shipping_advice_line_list[i].released_pallets=0
                              //           }
                              //           $.queryService.insert("shipping_advice_line", shipping_advice_line_list[i]);
                              //       }
                              //     }
                              //   }else {
                              //     // 检查是否有运单生成，有运单则报错
                              //     var check_bs_sql = "select count(1) as countt from shipment where order_base_gid in (select order_base_gid from tri_order_base where shipping_advice_gid = 'TRINA."+ shipping_advice_id +"')";
                              //     var check_bs_list = $.queryService.jdbcTemplate.queryForList(check_bs_sql);
                              //     if (check_bs_list[0].countt > 0) {
                              //       throw '发货通知行id为' + shipping_advice_id + '的通知已发放生成运单，不能更新'
                              //     }
                              //     //无新增删除的情况，则直接更新
                              //     var count=0
                              //     for (var i = 0; i < shipping_advice_line_list.length; i++) {
                              //       var flag=true
                              //       exist_list.forEach(function (exist) {
                              //         if(exist.shipping_advice_line_xid==shipping_advice_line_list[i].shipping_advice_line_xid){
                              //           count++
                              //           flag=common.check_sal_details($,exist,shipping_advice_line_list[i])
                              //           if(flag && (check_list[0].status == 'partial_released' || check_list[0].status == 'released')){
                              //             //如果通知明细的这些字段更改并且发放基础订单,则报错
                              //             throw '发货通知行id为' + shipping_advice_id + '的通知存在发放字段修改并且已发放'
                              //           }
                              //         }
                              //       })
                              //       // 检查是否已生成基础订单、运输订单，有则更新柜号
                              //       $.queryService.update("shipping_advice_line", shipping_advice_line_list[i]);
                              //       if (check_list[0].status == 'partial_released' || check_list[0].status == 'released') {
                              //         //有基础订单-更新基础订单明细柜号
                              //         var update_ob_sql = "update tri_order_base_line set lot_no = '"+ shipping_advice_line_list[i].lot_no +"' where shipping_advice_line_gid = '"+ shipping_advice_line_list[i].shipping_advice_line_gid +"'";
                              //         logmsg("===========update_ob_sql==========" + update_ob_sql);
                              //         $.queryService.jdbcTemplate.update(update_ob_sql);
                              //         // var shipping_advice_line_gid_str = "";
                              //         // for (var k = 0; k < shipping_advice_line_list.length; k++) {
                              //         //   if (shipping_advice_line_gid_str == "") {
                              //         //     shipping_advice_line_gid_str = shipping_advice_line_list[k].shipping_advice_line_gid;
                              //         //   }else {
                              //         //     shipping_advice_line_gid_str = shipping_advice_line_gid_str + "','" + shipping_advice_line_list[k].shipping_advice_line_gid;
                              //         //   }
                              //         // }
                              //         // var update_obl_sql = "update tri_order_base_line obl set obl.lot_no = (select sdl.lot_no from tri_shipping_advice_line sdl where sdl.shipping_advice_line_gid = obl.shipping_advice_line_gid) where obl.shipping_advice_line_gid in ('"+ shipping_advice_line_gid_str +"')";
                              //         // logmsg("==========update_obl_sql==========" + update_obl_sql);
                              //         // $.queryService.jdbcTemplate.update(update_obl_sql);
                              //         // if (or_flag) {
                              //           var update_or_sql = "update order_release_line orl set orl.attribute3 = '"+ shipping_advice_line_list[i].lot_no +"' where orl.obl_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid  = '"+ shipping_advice_line_list[i].shipping_advice_line_gid +"')"
                              //           logmsg("==========update_or_sql==========" + update_or_sql);
                              //           $.queryService.jdbcTemplate.update(update_or_sql);
                              //         // }
                              //       }
                              //     }
                              //     if(count!=shipping_advice_line_list.length){
                              //       throw '发货通知行id为' + shipping_advice_id + '的通知存在没有的明细,不能更新'
                              //     }
                              //   }
                              // }
                            }
                            //更新基础订单状态
                            if (order_base_gid_list.length > 0) {
                              var order_base_gid_str = '';
                              for (var ii = 0; ii < order_base_gid_list.length; ii++) {
                                if (ii == 0) {
                                  order_base_gid_str = "'" + order_base_gid_list[0] + "'";
                                }else {
                                  order_base_gid_str = order_base_gid_str + ",'" + order_base_gid_list[ii] + "'";
                                }
                              }
                              if (order_base_gid_str != '') {
                                var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,order_base_gid from tri_order_base_line where scp_deleted!='Y' and order_base_gid in ("+ order_base_gid_str +") group by order_base_gid";
                                logmsg("======select_obl_sql======" + select_obl_sql);
                                var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
                                logmsg("======select_obl_list======" + select_obl_list);
                                for (var iii = 0; iii < select_obl_list.length; iii++) {
                                  if (select_obl_list[iii].unreleased_sum == 0) {
                                    // 全部发放
                                    $.queryService.createUpdate("order_base").eq("order_base_gid",select_obl_list[iii].order_base_gid).set("status","released").update();
                                  }else if (parseFloat(select_obl_list[iii].qty_sum.toString()) > parseFloat(select_obl_list[iii].unreleased_sum.toString())) {
                                    // 部分发放
                                    $.queryService.createUpdate("order_base").eq("order_base_gid",select_obl_list[iii].order_base_gid).set("status","partial_released").update();
                                  }else {
                                    // 取消发放
                                    $.queryService.createUpdate("order_base").eq("order_base_gid",select_obl_list[iii].order_base_gid).set("status","release_cancel").update();
                                  }
                                }
                              }
                            }
                            //更新发货通知头状态
                            if (check_list[0].status != 'new') {
                              var select_sd_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,sum(released_pallets) as released_sum1,sum(unreleased_pallets) as unreleased_sum1,sum(pallets) as pallets_sum from tri_shipping_advice_line where shipping_advice_gid = 'TRINA."+shipping_advice_id +"' and scp_deleted <> 'Y'";
                              logmsg("======select_sd_sql======" + select_sd_sql);
                              var select_sd_list = $.queryService.jdbcTemplate.queryForList(select_sd_sql);
                              logmsg("======select_sd_list======" + select_sd_list);
                              if (scpStrIsNullOrEmpty(select_sd_list[0].released_sum.toString())) {
                                //发放总数为0或为空-取消发放/未发放
                                shipping_advice_map.status="release_cancel";
                              }else if (scpStrIsNullOrEmpty(select_sd_list[0].unreleased_sum.toString())) {
                                //未发放总数为0或为空-全部发放
                                shipping_advice_map.status="released";
                              }else {
                                //发放总数不为0或不为空，且，未发放总数不为0或不为空--部分发放
                                shipping_advice_map.status="partial_released";
                              }
                            }

                            if(shipping_advice_line_list.length){
                                shipping_advice_map.total_qty=shipping_advice_line_list[0].total_qty
                                shipping_advice_map.qty=shipping_advice_line_list[0].total_qty
                                shipping_advice_map.ctr=shipping_advice_line_list[0].ctr
                                shipping_advice_map.scp_change_status=scp_change_status
                            }
                            shipping_advice_map.put("is_scp_update","1")
                            for (var i = 0; i < shipping_advice_line_list.length; i++) {
                                // 230719 gaoyang 更新头上的目的港、贸易条款信息
                                if (!_isNullOrEmpty(shipping_advice_line_list[i].destination_port)) {
                                    shipping_advice_map.put("destination_port",shipping_advice_line_list[i].destination_port)
                                }else {
                                  shipping_advice_map.put("destination_port",null)
                                }
                                if (!_isNullOrEmpty(shipping_advice_line_list[i].customer_inco_term_gid)) {
                                    shipping_advice_map.put("customer_inco_term_gid",shipping_advice_line_list[i].customer_inco_term_gid)

                                }
                                if (!_isNullOrEmpty(shipping_advice_line_list[i].inco_term_gid)) {
                                    shipping_advice_map.put("inco_term_gid",shipping_advice_line_list[i].inco_term_gid)
                                }
                            }
                            $.queryService.update("shipping_advice", shipping_advice_map);
                        }
                    } else if ("D".equals(sync_identifier)) {
                        // 230706 gaoyang 更改接口删除逻辑，非物理删除，检查是否存在后续单据，而更新不同状态
                        if (check_list.size() <= 0) {
                            throw '发货通知行id为' + shipping_advice_id + '的通知不存在'
                        } else if (check_list.size() > 1) {
                            throw '发货通知行id为' + shipping_advice_id + '的通知多条重复数据'
                        }else {
                          if (!_isNullOrEmpty(check_list[0].scp_change_status)) {
                            if (check_list[0].scp_change_status.toString().indexOf('DELETE') >= 0) {
                              throw '发货通知行id为[' + shipping_advice_id + ']的通知已被删除，无法重复删除'
                            }
                          }
                          // 检查是否存在后续单据-基础订单
                          var check_ob_line_sql = "select count(1) as countt from tri_order_base_line where shipping_advice_gid = '"+ check_list[0].shipping_advice_gid +"'";
                          logmsg("====check_ob_line_sql====" + check_ob_line_sql);
                          var check_ob_line_list = $.queryService.jdbcTemplate.queryForList(check_ob_line_sql);
                          logmsg("====check_ob_line_list====" + check_ob_line_list);
                          if (check_ob_line_list[0].countt <= 0) {
                            // 无后续单据--SCP取消
                            $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",check_list[0].shipping_advice_gid).set("scp_change_status","DELETED_SCP").update();
                            // 发货通知明细打上删除标记
                            $.queryService.createUpdate("shipping_advice_line").eq("shipping_advice_gid",check_list[0].shipping_advice_gid).set("scp_deleted","Y").update();
                          }else {
                            // 有后续单据--取消(待处理)
                            $.queryService.createUpdate("shipping_advice").eq("shipping_advice_gid",check_list[0].shipping_advice_gid).set("scp_change_status","DELETED_PENDING").update();
                          }
                        }
                    }

            })

          /*if (!_isNullOrEmpty(error)){
              throw error
          }*/
          interface_log_map.put("interface_status","10");	//接口状态-正常
          responseData.setCode("200");
          responseData.setMessageType("success");
          responseData.setMessage("调用成功");
        } catch (e) {
          interface_log_map.put("error_message",e);	//异常信息
          interface_log_map.put("interface_status","20");	//接口状态-异常
          responseData.setCode("400");
          responseData.setMessageType("fail");
          responseData.setMessage(e);
          error=e
        }
        logmsg("=======error信息为"+error)

        if (common.isNullOrEmpty(error)){
            logmsg("======新增的发货通知为"+common.toJson(insert_sp_list))
            logmsg("======新增的发货通知明细为"+common.toJson(insert_spl_list))
            var last_flag=false
            if (insert_spl_list.length){
                var set = new java.util.HashSet()
                insert_spl_list.forEach(function (spl) {
                    set.add(spl.shipping_advice_line_xid)
                })
                if (insert_spl_list.size()!=set.size()){
                    //表示有重复lot_line_id需要报错
                    last_flag=true
                    responseData.setMessage("存在lot_line_id重复的情况,请检查");
                    responseData.setCode("400");
                    responseData.setMessageType("fail");
                }
            }
            if (insert_sp_list.length && last_flag==false){
                $.queryService.batchInsert("shipping_advice", insert_sp_list);
            }
            if (insert_spl_list.length && last_flag==false){
                $.queryService.batchInsert("shipping_advice_line", insert_spl_list);
            }
        }
        //插入日志表2
        try {
          interface_log_map.put("interface_code","shippingAdviceSync");	//接口代码
          interface_log_map.put("interface_name","发货通知同步接口");	//接口描述
          interface_log_map.put("interface_type","HTTP");	//接口类型
          interface_log_map.put("external_system","SCP");	//外部系统
          interface_log_map.put("interface_way","接收");	//接口方式
          interface_log_map.put("request_data",bodyJson);	//请求报文
          interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
          $.queryService.insert("interface_log",interface_log_map);
        } catch (e) {
          // responseData.setCode("400");
          // responseData.setMessageType("fail");
          // responseData.setMessage('日志表插入失败，请稍后重试');
          logmsg("==========shippingAdviceSync====日志表插入失败，请稍后重试====" + e)
        }
        logmsg("==========shippingAdviceSync====结束====")
        httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.shippingAdviceSync.user = 'TRINA.IT'
//发货通知-内部SO信息-接口
httpHandlers.shippingAdviceInnerSo = function ($, httpRequest, httpResponse) {
    logmsg("==========shipping_advice_inner_SO====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_map = common.fromJson(bodyJson)
    logmsg("=========json_map==========" + json_map)

    var data = common.hashMap();
    var result = common.hashMap()
    var interface_log_map = common.hashMap();
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //定义校验变量
    var check_map=common.hashMap()
    try {
      var sync_identifier = json_map.get("sync_identifier"); //同步标识
      var shipping_advice_id = json_map.get("shipping_advice_id"); //发货通知单号
      var lines = json_map.get("lines"); //明细数据
      sync_identifier = _isNullOrEmpty(sync_identifier) ? sync_identifier : sync_identifier.toString().replaceAll("\"", "");
      shipping_advice_id = _isNullOrEmpty(shipping_advice_id) ? shipping_advice_id : shipping_advice_id.toString().replaceAll("\"", "");
      logmsg("=========sync_identifier==========" + sync_identifier)
      logmsg("=========shipping_advice_id==========" + shipping_advice_id)
      logmsg("=========lines==========" + lines)
      // 1、校验发货通知内部so接口参数
      // common.check_delivery_advive_inner_so_params($,json_map,check_map)

      // 2、循环明细数据进行分组
      var lines_group_by_lineno = common.hashMap();
      if (lines.size() <= 0) {
        throw '未接收到明细数据'
      }
      for (var i = 0; i < lines.size(); i++) {
        var shipping_advice_line_id = lines.get(i).get("shipping_advice_line_id");
        shipping_advice_line_id = _isNullOrEmpty(shipping_advice_line_id) ? shipping_advice_line_id : shipping_advice_line_id.toString().replaceAll("\"", "");
        if (!lines_group_by_lineno[shipping_advice_line_id]) {
          var list = common.arrayList();
          list.add(lines.get(i));
          lines_group_by_lineno[shipping_advice_line_id] = list;
        }else {
          lines_group_by_lineno[shipping_advice_line_id].add(lines.get(i));
        }
      }

      logmsg("=========lines_group_by_lineno==========" + lines_group_by_lineno)
      // 3、循环分组后的明细，分别进行数据处理
      for (var key in lines_group_by_lineno) {
        // 3.1、根据发货通知单号+行号查询发货通知是否存在-理论上必定存在
        var check_list = $.queryService.select("shipping_advice").eq("shipping_advice_xid",key).eq("shipping_advice_id",shipping_advice_id).findAll();
        if (check_list.size() <= 0) {
          throw '根据发货通知单号['+ shipping_advice_id +']和行id['+ key +']，查询不到发货通知数据，请先传输发货通知同步接口'
        }else {
          if (!_isNullOrEmpty(check_list[0].scp_change_status)) {
            if (check_list[0].scp_change_status.toString().indexOf('DELETE') >= 0) {
              throw '发货通知行id为[' + shipping_advice_id + ']的通知已被删除，无法新增'
            }
          }
        }
        // 构造明细数据
        var lines_data =lines_group_by_lineno.get(key);
        // logmsg("=========key==========" + key)
        // logmsg("=========lines_data==========" + lines_data)
        if (lines_data.length <= 0) {
          break;
        }
        common.check_delivery_advive_inner_so_params($,sync_identifier,shipping_advice_id,check_list[0],lines_data,check_map)
        // common.check_delivery_advive_params($, item, check_map)
        var line_check_list1 = $.queryService.select("shipping_advice_line").eq("shipping_advice_gid","TRINA."+key).findAll();
        var line_check_list2 = $.queryService.select("shipping_advice_line2").eq("shipping_advice_gid","TRINA."+key).orderBy("insert_date", "DESC").findAll();

        // 3.2、数据处理
        if ("U".equals(sync_identifier)){
          var is_first = true;
          // 3.2.1、新增
          // 3.2.1.1、校验明细数据是否为原始数据行，否则报错，是则继续处理
          if (line_check_list1.size() <= 0) {
            throw '根据行号未查询到发货通知明细数据，请联系业务处理'
          }else if (line_check_list1.size() > 1) {
            // throw '根据行号查询到多条发货通知明细数据，请检查接口同步标识是否为U，或联系业务人员处理'
            is_first = false;
          }else {
            if (line_check_list1[0].is_orig != '1' && line_check_list1[0].is_orig != 1) {
              // throw '根据行号查询到的发货通知明细，不是原始发货通知行，请联系业务人员处理'
              is_first = false;
            }
          }
          if (is_first) {
            var shipping_advice_line_list = createShippingAdviceSoLinesInsertMap($,lines_data, "TRINA." + key, check_list[0].sales_area, check_list[0].customer,line_check_list1);
            logmsg("=========shipping_advice_line_list==========" + shipping_advice_line_list);

            // 3.2.1.2、是原始数据行，则判断总数量是否一致，否则(检查发货通知是否已发放，是则报错，否则继续)，是则继续
            if (parseInt(shipping_advice_line_list[0].total_qty) != parseInt(line_check_list1[0].total_qty)) {
              // 不一致
              if (check_list[0].status != 'new' && check_list[0].status != 'release_cancel') {
                throw '总片数跟原始行数据上不一致，且发货通知已发放，请联系业务人员处理'
              }
            }
            // 3.2.1.3、总数量一致，则将原始数据行复制新增至明细2表，清空发货通知明细数据，并新增接口传来的数据
            $.queryService.insert("shipping_advice_line2",line_check_list1[0]);
            // $.queryService.delete("shipping_advice_line",line_check_list1[0].shipping_advice_line_gid);
            var delete_sql = "delete from tri_shipping_advice_line where shipping_advice_gid = 'TRINA."+ key +"'";
            logmsg("===========delete_sql=========" + delete_sql);
            $.queryService.jdbcTemplate.update(delete_sql);
            var head_free_qty = 0;
            //生成完基础订单明细之后更新发货通知明细
            var update_shipping_advice_line_list=common.arrayList()
            for (var i = 0; i < shipping_advice_line_list.length; i++) {
              if (shipping_advice_line_list[i].lineSyncIdentifier == 'D') {
                shipping_advice_line_list.remove(i);
                i--;
                continue;
              }
              // 230719 gaoyang 更新头上的目的港、贸易条款信息
              if (!_isNullOrEmpty(shipping_advice_line_list[i].destination_port)) {
                check_list[0].destination_port = shipping_advice_line_list[i].destination_port
              }
              if (!_isNullOrEmpty(shipping_advice_line_list[i].customer_inco_term_gid)) {
                check_list[0].customer_inco_term_gid = shipping_advice_line_list[i].customer_inco_term_gid
              }
              if (!_isNullOrEmpty(shipping_advice_line_list[i].inco_term_gid)) {
                check_list[0].inco_term_gid = shipping_advice_line_list[i].inco_term_gid
              }
              var update_sal_map=common.hashMap()
              shipping_advice_line_list[i].unreleased_qty=shipping_advice_line_list[i].qty
              shipping_advice_line_list[i].released_qty=0
              if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].free_qty)) {
                head_free_qty = head_free_qty + parseInt(shipping_advice_line_list[i].free_qty);
              }
              if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].pallets)&&!scpStrIsNullOrEmpty(shipping_advice_line_list[i].qty_per_pallet)&&shipping_advice_line_list[i].pallets>0&&shipping_advice_line_list[i].qty_per_pallet>0){
                shipping_advice_line_list[i].unreleased_pallets=shipping_advice_line_list[i].pallets
                shipping_advice_line_list[i].released_pallets=0
              }else{
                shipping_advice_line_list[i].unreleased_pallets=0
                shipping_advice_line_list[i].released_pallets=0
              }
              //表示发货通知已发放
              if (check_list[0].status != 'new' && check_list[0].status != 'release_cancel') {
                  update_sal_map.put("shipping_advice_line_gid",shipping_advice_line_list[i].shipping_advice_line_gid)
                  update_sal_map.put("released_qty",shipping_advice_line_list[i].qty)
                  update_sal_map.put("unreleased_qty",0)
                  //shipping_advice_line_list[i].released_qty=shipping_advice_line_list[i].qty
                  //shipping_advice_line_list[i].unreleased_qty=0
                  if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].pallets)&&!scpStrIsNullOrEmpty(shipping_advice_line_list[i].qty_per_pallet)&&shipping_advice_line_list[i].pallets>0&&shipping_advice_line_list[i].qty_per_pallet>0){
                      //shipping_advice_line_list[i].unreleased_pallets=0
                      update_sal_map.put("unreleased_pallets",0)
                      update_sal_map.put("released_pallets",shipping_advice_line_list[i].pallets)
                      //shipping_advice_line_list[i].released_pallets=shipping_advice_line_list[i].pallets
                  }
                  //后面更新发货通知明细qty和pallets
                  update_shipping_advice_line_list.add(update_sal_map)
              }
            }
            //校验是否存在重复明细
            var repeat=check_exist_repeat_lot_line_so($,shipping_advice_line_list)
            if (repeat){
                throw '发货通知id为' + shipping_advice_id + '的明细存在lot_line_id重复,请检查'
            }
            shipping_advice_line_list.forEach(function (shipping_advice_line) {
                shipping_advice_line.is_scp_update="1"
            })
            $.queryService.batchInsert("shipping_advice_line",shipping_advice_line_list);
            check_list[0].qty = shipping_advice_line_list[0].total_qty;
            check_list[0].ctr = shipping_advice_line_list[0].ctr;
            check_list[0].is_changed = '1';
            check_list[0].free_qty = head_free_qty;
            // 230719 gaoyang 更新头上的目的港、贸易条款信息
            $.queryService.update("shipping_advice",check_list[0],"qty","ctr","is_changed","order_type","free_qty","destination_port","customer_inco_term_gid","inco_term_gid");
            // 230425 gaoyang 检查是否存在基础订单，是则更新基础订单明细
            // var check_ob_sql = "select order_base_gid,order_base_xid,status from tri_order_base where shipping_advice_gid = 'TRINA."+ key +"'";
            var check_ob_sql = "select ob.order_base_gid,ob.order_base_xid,ob.status from tri_order_base_line obl left join tri_order_base ob on ob.order_base_gid = obl.order_base_gid where obl.shipping_advice_gid = 'TRINA."+ key +"' group by ob.order_base_gid,ob.order_base_xid,ob.status";
            logmsg("============check_ob_sql===========" + check_ob_sql);
            var check_ob_list = $.queryService.jdbcTemplate.queryForList(check_ob_sql)
            logmsg("============check_ob_list===========" + check_ob_list);
            if (check_ob_list.length > 0) {
              // 230508 gaoyang 增加校验-第一次更新时，需要校验基础订单是否发放，发放则提示错误
              for (var k = 0; k < check_ob_list.length; k++) {
                if (check_ob_list[k].status != 'new' && check_ob_list[k].status != 'release_cancel' && check_ob_list[k].status != 'booking_confirmed') {
                  throw '发货通知['+ shipping_advice_id +']发放的基础订单已发放，请联系业务人员处理';
                }
              }
              //已生成基础订单
              $.queryService.delete("order_base_line").eq("order_base_gid",check_ob_list[0].order_base_gid).eq("shipping_advice_gid","TRINA."+key).execute();
              // 插入基础订单明细
              var total_map = common.createOrderBaseLine($,shipping_advice_line_list,check_ob_list[0].order_base_xid,check_list[0].order_type,check_list[0].customer,null,true);
              //更新发货通知明细
              if (update_shipping_advice_line_list.length){
                  update_shipping_advice_line_list.forEach(function (update_shipping_advice_line) {
                      update_shipping_advice_line.is_scp_update="1"
                  })
                  $.queryService.batchUpdate("shipping_advice_line", update_shipping_advice_line_list, "released_qty", "unreleased_qty", "unreleased_pallets","released_pallets");
              }
              // 更新基础订单头的总功率和总片数
              var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
              var ob_update = $.queryService.createUpdate("order_base").eq("order_base_xid",check_ob_list[0].order_base_xid).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("inco_term_gid",shipping_advice_line_list[0].inco_term_gid).set("customer_inco_term_gid",shipping_advice_line_list[0].customer_inco_term_gid).set("clearing_company",shipping_advice_line_list[0].ac_set);
              if (shipping_advice_line_list[0].inco_term_gid != 'FCA') {
                ob_update.set("port_of_dis_location_gid",shipping_advice_line_list[0].destination_port_gid);
              }
              if (check_list[0].order_type.indexOf('国内组件') >= 0) {
                // 始发地
                var source_sql = "select location_gid from location where location_xid = (select replace(city,'市','') from location where location_gid = '"+ shipping_advice_line_list[0].reservoir_area_gid +"')";
                var source_list = $.queryService.jdbcTemplate.queryForList(source_sql);
                logmsg("=============source_sql=============" + source_sql);
                logmsg("=============source_list=============" + source_list);
                if (source_list.size() > 0) {
                  ob_update.set("source_location_gid",source_list[0].location_gid);  //库区城市-始发地
                }else {
                  ob_update.set("source_location_gid",shipping_advice_line_list[0].reservoir_area_gid);  //库区-始发地
                }
              }else {
                ob_update.set("source_location_gid",shipping_advice_line_list[0].reservoir_area_gid);  //库区-始发地
              }
              ob_update.set("dest_location_gid",shipping_advice_line_list[0].dest_location_gid);  //目的地
              ob_update.set("port_of_load_location_gid",shipping_advice_line_list[0].port_of_load_location_gid);  //始发港-起运港
              ob_update.set("equipment_group_gid","TRINA."+shipping_advice_line_list[0].max_model);  //车型-最大车型
              ob_update.update();
            }
          }else {
            //执行更新操作
            var bu_ac_set_check_map = common.hashMap();  //账套对应BU
            var acset_check_map = common.hashMap();  //库区基础数据
            var acset_list=$.queryService.select("erp_id").findAll("code")//库区基础数据
            if(acset_list.length){
              acset_list.forEach(function (ac) {
                acset_check_map.put(ac.code,"1")
              })
            }
            var type_check_map = common.hashMap();  //产品类型
            var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
            var shipping_advice_map = check_list[0];
            var shipping_advice_line_list = common.arrayList();
            var order_base_gid_list = common.arrayList();
            if (line_check_list2.size() > 0) {
              shipping_advice_line_list = createShippingAdviceSoLinesInsertMap($,lines_data, "TRINA." + key, check_list[0].sales_area, check_list[0].customer,line_check_list2);
            }else {
              throw '根据行号未查到原始行数据，请检查是否需要通过发货通知同步接口更新，或联系业务人员处理'
            }
            logmsg("============更新之前的头数据为"+common.toJson(shipping_advice_map))
            logmsg("============更新之前的明细数据为"+common.toJson(shipping_advice_line_list))
            var exist_list=$.queryService.select("shipping_advice_line").eq("shipping_advice_gid","TRINA."+key).ne("scp_deleted","Y").findAll();
            var exist_list_deleted=$.queryService.select("shipping_advice_line").eq("shipping_advice_gid","TRINA."+key).eq("scp_deleted","Y").findAll();
            if (exist_list.size() <= 0) {
              throw "根据发货通知行号["+ key +"]查询不到发货通知行数据，请联系业务人员处理";
            }
            // 230706 gaoyang 改单-重写逻辑-初始化发货通知头改单状态字段值
            var scp_change_status = 'UPDATED_HEAD'  //表头有更新，柜明细无更新
            //校验是否存在重复明细
            var repeat=check_exist_repeat_lot_line($,shipping_advice_line_list,sync_identifier)
            if (repeat){
                throw '发货通知id为' + key + '的明细存在柜信息行号重复,请检查'
            }
            // 230706 gaoyang 改单-重写逻辑
            // 1、明细按照同步标识进行分组
            var list_i = common.arrayList();
            var list_d = common.arrayList();
            var list_u = common.arrayList();
            for (var i = 0; i < shipping_advice_line_list.length; i++) {
              if (shipping_advice_line_list[i].lineSyncIdentifier == 'I') {
                scp_change_status = 'UPDATED_HEAD_LINES';
                list_i.add(shipping_advice_line_list[i]);
                // 1.1、有明细新增，校验是否已存在
                for (var j = 0; j < exist_list.length; j++) {
                  if ((shipping_advice_line_list[i].shipping_advice_line_gid == exist_list[j].shipping_advice_line_gid) && (shipping_advice_line_list[i].shipping_advice_gid == exist_list[j].shipping_advice_gid)) {
                    throw '柜信息行ID：[' + shipping_advice_line_list[i].shipping_advice_line_xid + ']已存在，无法新增'
                  }
                }
                for (var j = 0; j < exist_list_deleted.length; j++) {
                  if ((shipping_advice_line_list[i].shipping_advice_line_gid == exist_list_deleted[j].shipping_advice_line_gid) && (shipping_advice_line_list[i].shipping_advice_gid == exist_list_deleted[j].shipping_advice_gid)) {
                    throw '柜信息行ID：[' + shipping_advice_line_list[i].shipping_advice_line_xid + ']已删除，无法新增'
                  }
                }
                // 1.2、插表
                shipping_advice_line_list[i].unreleased_qty = shipping_advice_line_list[i].qty
                shipping_advice_line_list[i].released_qty = 0
                shipping_advice_line_list[i].unreleased_pallets = shipping_advice_line_list[i].pallets
                shipping_advice_line_list[i].released_pallets = 0
                $.queryService.insert("shipping_advice_line", shipping_advice_line_list[i]);
              }else if (shipping_advice_line_list[i].lineSyncIdentifier == 'D') {
                scp_change_status = 'UPDATED_HEAD_LINES';
                list_d.add(shipping_advice_line_list[i].shipping_advice_line_gid);
              }else if (shipping_advice_line_list[i].lineSyncIdentifier == 'U') {
                scp_change_status = 'UPDATED_HEAD_LINES';
                list_u.add(shipping_advice_line_list[i]);
              }else if (_isNullOrEmpty(shipping_advice_line_list[i].lineSyncIdentifier)) {
              logmsg("==========无处理==========" + shipping_advice_line_list[i]);
                //240320 START GAOYANG 未标记的明细不处理，注释U处理代码
                // // 标记为空，直接视作有更新
                // scp_change_status = 'UPDATED_HEAD_LINES';
                // list_u.add(shipping_advice_line_list[i]);
                //240320 END
              }
            }
            logmsg("==========list_i==========" + list_i)
            logmsg("==========list_d==========" + list_d)
            logmsg("==========list_u==========" + list_u)
            // 2、分别处理
            if (list_d.length > 0) {
              // 有明细删除，接打上取消标记
              $.queryService.createUpdate("shipping_advice_line").in("shipping_advice_line_gid",list_d).set("scp_deleted","Y").set("is_scp_update","1").update();
              var obl_gid = $.queryService.select("order_base_line").in("shipping_advice_line_gid",list_d).findAll("order_base_line_gid","order_base_gid");
              if (obl_gid.length > 0) {
                var obl_gid_list = common.arrayList();
                var ob_gid_list = common.arrayList();
                for (var i = 0; i < obl_gid.length; i++) {
                  obl_gid_list.add(obl_gid[i].order_base_line_gid);
                  ob_gid_list.add(obl_gid[i].order_base_gid);
                }
                order_base_gid_list.addAll(ob_gid_list);
                $.queryService.createUpdate("order_base_line").in("order_base_line_gid",obl_gid_list).set("scp_deleted","Y").update();
                $.queryService.createUpdate("order_release_line").in("obl_gid",obl_gid_list).set("scp_deleted","Y").update();
                $.queryService.createUpdate("shipment_line").in("order_base_line_gid",obl_gid_list).set("scp_deleted","Y").update();
                //更新运单明细之后重新调用wms装车计划接口
                var shipments=$.queryService.select("shipment_query").in("order_base_gid",ob_gid_list).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
                if (shipments.length){
                    try {
                        common.resolve_loading_plan_result($, shipments)
                    } catch (e) {
                        logmsg("======调用装车计划接口报错"+e)
                    }
                }
              }
            }
            if (list_u.length > 0) {
              // 有明细更新
              // a、存在性校验、数量变更校验分组
              var list_u_qty = common.arrayList();  //有数量变更
              var list_u_qty_gid = common.arrayList();  //有数量变更
              var list_u_qty_str = "";  //有数量变更
              var list_u_no_qty = common.arrayList(); //无数量变更
              var list_u_no_qty_gid = common.arrayList(); //无数量变更
              var list_u_no_qty_str = ""; //无数量变更
              for (var i = 0; i < list_u.length; i++) {
                var check_u_exist_flag = false; //存在性校验flag
                // 双循环判断存在性校验和数量变更校验
                for (var j = 0; j < exist_list.length; j++) {
                  if ((list_u[i].shipping_advice_line_gid == exist_list[j].shipping_advice_line_gid) && (list_u[i].shipping_advice_gid == exist_list[j].shipping_advice_gid)) {
                    check_u_exist_flag = true;  //存在则标记为true
                    if (parseInt(list_u[i].qty) == parseInt(exist_list[j].qty)) {
                      // 数量未变更，则同步原始发放数量、发放托盘数
                      list_u[i].unreleased_qty = exist_list[j].unreleased_qty
                      list_u[i].released_qty = exist_list[j].released_qty
                      list_u[i].unreleased_pallets = exist_list[j].unreleased_pallets
                      list_u[i].released_pallets = exist_list[j].released_pallets
                      list_u_no_qty.add(list_u[i]);
                      list_u_no_qty_gid.add(list_u[i].shipping_advice_line_gid);
                      if (list_u_no_qty_str == "") {
                        list_u_no_qty_str = "'" + list_u[i].shipping_advice_line_gid + "'";
                      }else {
                        list_u_no_qty_str = list_u_no_qty_str + ",'" + list_u[i].shipping_advice_line_gid + "'";
                      }
                    }else {
                      list_u[i].unreleased_qty = list_u[i].qty
                      list_u[i].released_qty = 0
                      list_u[i].unreleased_pallets = list_u[i].pallets
                      list_u[i].released_pallets = 0
                      list_u_qty.add(list_u[i]);
                      list_u_qty_gid.add(list_u[i].shipping_advice_line_gid);
                      if (list_u_qty_str == "") {
                        list_u_qty_str = "'" + list_u[i].shipping_advice_line_gid + "'";
                      }else {
                        list_u_qty_str = list_u_qty_str + ",'" + list_u[i].shipping_advice_line_gid + "'";
                      }
                    }
                    break;
                  }
                }
                for (var j = 0; j < exist_list_deleted.length; j++) {
                  if ((list_u[i].shipping_advice_line_gid == exist_list_deleted[j].shipping_advice_line_gid) && (list_u[i].shipping_advice_gid == exist_list_deleted[j].shipping_advice_gid)) {
                    throw '柜信息行ID：[' + list_u[i].shipping_advice_line_xid + ']已删除，无法更新'
                  }
                }
                if (!check_u_exist_flag) {
                  //匹配不到原明细数据，则报错
                  throw '根据柜信息行ID：[' + list_u[i].shipping_advice_line_xid + ']匹配不到原明细数据，无法更新，请调整为新增或删除'
                }
              }
              logmsg("list_u_qty================" + list_u_qty);
              logmsg("list_u_no_qty================" + list_u_no_qty);
              // b、无数量变更--直接更新并更新后续单据
              if (list_u_no_qty.length > 0) {
                //240319 START GAOYANG 插入中间表数据，做后续批处理
                var delete_shipping_advice_line_api_sql1 = "delete from tri_shipping_advice_line_api where shipping_advice_line_gid in ("+ list_u_no_qty_str +")";
                logmsg("========delete_shipping_advice_line_api_sql1=========" + delete_shipping_advice_line_api_sql1);
                $.queryService.jdbcTemplate.update(delete_shipping_advice_line_api_sql1);
                $.queryService.batchInsert("shipping_advice_line_api", list_u_no_qty);
                // for (var i = 0; i < list_u_no_qty.length; i++) {
                //   $.queryService.delete("shipping_advice_line",list_u_no_qty[i].shipping_advice_line_gid);
                // }
                // $.queryService.batchUpdate("shipping_advice_line",list_u_no_qty);
                var delete_shipping_advice_line_sql1 = "delete from tri_shipping_advice_line where shipping_advice_line_gid in ("+ list_u_no_qty_str +")";
                logmsg("========delete_shipping_advice_line_sql1=========" + delete_shipping_advice_line_sql1);
                $.queryService.jdbcTemplate.update(delete_shipping_advice_line_sql1);
                //240319 END
                list_u_no_qty.forEach(function (list_u) {
                    list_u.is_scp_update="1"
                })
                $.queryService.batchInsert("shipping_advice_line",list_u_no_qty);
                // 同步后续单据--OBL/ORL/SML
                var obl_update = getOblUpdateField();
                // var orl_update = getOrlUpdateField();
                var sml_update = getSmlUpdateField();
                var sal_gids=common.arrayList()
                for (var i = 0; i < list_u_no_qty.length; i++) {
                  var newSdlLine = list_u_no_qty[i];
                  sal_gids.add(newSdlLine.shipping_advice_line_gid)
                  // 处理基础订单及明细
                  var oblUpdateSrvice = $.queryService.createUpdate("order_base_line").eq("shipping_advice_line_gid",newSdlLine.shipping_advice_line_gid)
                  oblUpdateSrvice.set("scp_deleted","U")
                  for (var j = 0; j < obl_update.length; j++) {
                    var oblColumn = obl_update[j];
                    var oblValue = newSdlLine.get(oblColumn);
                    if (oblColumn == 'ac_set') {
                      if (shipping_advice_map.order_type != '海外料件' && shipping_advice_map.order_type != '海外组件') {
                        var index=common.isNullOrEmpty(newSdlLine.gpi_no)?-1:newSdlLine.gpi_no.indexOf("-")
                        if (index>0){
                          var ac_set=newSdlLine.gpi_no.substring(0,index)
                          if (!common.isNullOrEmpty(acset_check_map.get(ac_set))){
                            oblValue = ac_set //账套
                            //240319 START GAOYANG 账套对应BU增加checkMap，减少查询次数
                            if (!common.isNullOrEmpty(bu_ac_set_check_map.get(ac_set))) {
                              var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll();
                              if (bu_check_list.length){
                                oblUpdateSrvice.set("bu",bu_check_list[0].sou1) //BU
                                bu_ac_set_check_map.put(ac_set,bu_check_list[0].sou1);
                              }else {
                                oblUpdateSrvice.set("bu",null)
                                bu_ac_set_check_map.put(ac_set,null);
                              }
                            }else {
                              oblUpdateSrvice.set("bu",bu_ac_set_check_map.get(ac_set))
                            }
                            //240319 END
                          }else{
                            oblValue = null //账套
                            oblUpdateSrvice.set("bu",null)
                          }
                        }else{
                          oblValue = null //账套
                          oblUpdateSrvice.set("bu",null)
                        }
                      }
                    }else if (oblColumn == 'item_type') {
                      if (!type_check_map.get(newSdlLine.type)) {
                        var zjlj_list= $.queryService.select("item_query").eq("packaged_item_xid",newSdlLine.type).findAll("item__attribute1")
                        if (zjlj_list.length && zjlj_list[0].item__attribute1=='组件'){
                          type_check_map.put(newSdlLine.type,"组件")
                          oblValue = "组件" //产品-产品类型
                        }else{
                          type_check_map.put(newSdlLine.type,"料件")
                          oblValue = "料件" //产品-产品类型
                        }
                      }else {
                        oblValue = type_check_map.get(newSdlLine.type) //产品-产品类型
                      }
                    }else if (oblColumn == 'port_of_dis_location_gid') {
                      oblValue = newSdlLine.destination_port_gid
                    }else if (oblColumn == 'source_location_gid') {
                      oblValue = newSdlLine.reservoir_area_gid
                      // 库区gid是否存在，存在则记录地点信息，并发放至基础订单
                      if (!_isNullOrEmpty(oblValue)) {
                        if (_isNullOrEmpty(location_map[oblValue])) {
                          var location_check_list = $.queryService.select("location").eq("location_gid",oblValue).eq("is_active","Y").findAll();
                          if (location_check_list.size() > 0) {
                            location_map[oblValue] = location_check_list[0];
                          }
                        }
                        if(!common.isNullOrEmpty(location_map[oblValue])){
                          oblUpdateSrvice.set("source_contacts",location_map[oblValue].attribute2);  //发货联系人
                          oblUpdateSrvice.set("source_tel",location_map[oblValue].attribute3);  //发货联系方式
                          oblUpdateSrvice.set("source_province",location_map[oblValue].province);  //发货省份
                          oblUpdateSrvice.set("source_city",location_map[oblValue].city);  //发货城市
                          oblUpdateSrvice.set("source_destination",location_map[oblValue].description);  //发货详细地址
                        }
                      }
                    }else if (oblColumn == 'dest_location_gid') {
                      // 如果目的地不存在，则匹配
                      if (_isNullOrEmpty(oblValue)) {
                        /*if (!_isNullOrEmpty(newSdlLine.receiving_province)) {
                          if (newSdlLine.receiving_province.length >= 6) {
                            throw '收货省份过长'
                          }
                        }*/
                        var line_dest_location_gid = common.get_dest_location_gid($,newSdlLine.sign,newSdlLine.tel,newSdlLine.destination,customer,newSdlLine.receiving_province,newSdlLine.receiving_city);
                        logmsg("========line_dest_location_gid=======" + line_dest_location_gid);
                        oblValue = line_dest_location_gid;
                      }
                      if (!_isNullOrEmpty(oblValue)) {
                        if (_isNullOrEmpty(location_map[oblValue])) {
                          var location_check_list = $.queryService.select("location").eq("location_gid",oblValue).findAll();
                          logmsg("========location_check_list=======" + location_check_list);
                          if (location_check_list.size() > 0) {
                            location_map[oblValue] = location_check_list[0];
                            // 若目的地失效，则更改为有效
                            if (location_check_list[0].is_active != 'Y') {
                              throw '运输地点:['+ location_check_list[0].location_xid +']，已失效，请处理后再发放'
                            }
                          }else {
                            throw '运输地点:['+ oblValue +']，已被删除，请处理后再发放'
                          }
                        }
                        oblUpdateSrvice.set("dest_contacts",location_map[oblValue].attribute2);  //收货联系人
                        oblUpdateSrvice.set("dest_tel",location_map[oblValue].attribute3);  //收货联系方式
                        oblUpdateSrvice.set("receiving_province",location_map[oblValue].province);  //收货省份
                        oblUpdateSrvice.set("receiving_city",location_map[oblValue].city);  //收货城市
                        oblUpdateSrvice.set("destination",location_map[oblValue].description);  //收货详细地址
                      }
                    }
                    oblUpdateSrvice.set(oblColumn,oblValue)
                  }
                  oblUpdateSrvice.update();
                  //240319 START GAOYANG 无数量变更的后续单据更新，更改为批处理，放置循环后
                  // // 更新免费片数
                  // var update_free_obl_sql = "update tri_order_base_line set free_qty = "+ newSdlLine.free_qty +" where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"' and is_free_qty = '1'";
                  // logmsg("==========update_free_obl_sql==========" + update_free_obl_sql);
                  // $.queryService.jdbcTemplate.update(update_free_obl_sql)
                  // // 更新obl/ob总功率
                  // var update_totalmw_obl_sql = "update tri_order_base_line set total_w = power*qty where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"'";
                  // logmsg("==========update_totalmw_obl_sql==========" + update_totalmw_obl_sql);
                  // $.queryService.jdbcTemplate.update(update_totalmw_obl_sql)
                  // var update_totalmw_ob_sql = "update tri_order_base ob set ob.free_qty = (select sum(free_qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.power = (select sum(total_w) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.total_mw = (select sum(total_w)/1000000 from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.qty = (select sum(qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.pallets = (select sum(pallets) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y') where ob.order_base_gid in (select order_base_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')";
                  // logmsg("==========update_totalmw_ob_sql==========" + update_totalmw_ob_sql);
                  // $.queryService.jdbcTemplate.update(update_totalmw_ob_sql)
                  //
                  // var packaged_item_gid_sql = "select packaged_item_gid from packaged_item where packaged_item_xid =upper('"+ newSdlLine.type +"')";
                  // logmsg("====fahuotongzhi-tongbu===packaged_item_gid_sql====" + packaged_item_gid_sql);
                  // var list = $.jdbcTemplate.queryForList(packaged_item_gid_sql);
                  // var packaged_item_gid = '';
                  // if (list.size() > 0) {
                  //   packaged_item_gid = list[0].packaged_item_gid;
                  // }
                  // // 处理运输订单及明细
                  // var orlUpdateServiceSql = "update order_release_line set INITIAL_ITEM_GID = '"+ packaged_item_gid +"', PACKAGED_ITEM_GID = '"+ packaged_item_gid +"', ATTRIBUTE3 = '"+ newSdlLine.lot_no +"', ATTRIBUTE5 = '"+ newSdlLine.power +"', put_away_zone = '"+ newSdlLine.reservoir_area +"', scp_deleted = 'U' where OBL_GID in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')"
                  // logmsg("====fahuotongzhi-tongbu===orlUpdateServiceSql====" + orlUpdateServiceSql);
                  // $.queryService.jdbcTemplate.update(orlUpdateServiceSql)
                  // // 更新免费片数
                  // var orlFreeUpdateServiceSql = "update order_release_line set free_qty = "+ newSdlLine.free_qty +" where obl_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"') and is_free_qty = '1'"
                  // logmsg("====fahuotongzhi-tongbu===orlFreeUpdateServiceSql====" + orlFreeUpdateServiceSql);
                  // $.queryService.jdbcTemplate.update(orlFreeUpdateServiceSql)
                  //
                  // // 处理运单及明细
                  // var smlUpdateServiceSql = "update tri_shipment_line set packaged_item_gid = '"+ packaged_item_gid +"', packaged_item_xid = '"+ newSdlLine.type +"', lot_no = '"+ newSdlLine.lot_no +"', power = '"+ newSdlLine.power +"', current_grading = '"+ newSdlLine.current_grading +"', so = '"+ newSdlLine.so +"', so_line_no = '"+ newSdlLine.so_line_no +"', gpi_no = '"+ newSdlLine.gpi_no +"', customer_pi_number = '"+ newSdlLine.customer_pi_number +"', put_away_zone = '"+ newSdlLine.reservoir_area +"', scp_deleted = 'U' where order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')"
                  // logmsg("====fahuotongzhi-tongbu===smlUpdateServiceSql====" + smlUpdateServiceSql);
                  // $.queryService.jdbcTemplate.update(smlUpdateServiceSql)
                  // 更新运单明细-始发地信息
                  if (!_isNullOrEmpty(newSdlLine.reservoir_area_gid)) {
                    var smlSourUpdateServiceSql = "update tri_shipment_line sml set sml.source_location_gid = '"+ newSdlLine.reservoir_area_gid +"' where sml.order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"') and exists(select 'Y' from shipment where shipment_gid = sml.shipment_gid and attribute_number4 in (1,2))"
                    logmsg("====fahuotongzhi-tongbu===smlSourUpdateServiceSql====" + smlSourUpdateServiceSql);
                    $.queryService.jdbcTemplate.update(smlSourUpdateServiceSql)
                  }
                  // // 更新免费片数
                  // var smlFreeUpdateServiceSql = "update tri_shipment_line sml set sml.free_qty = (select free_qty from order_release_line where obl_gid = sml.order_base_line_gid and order_release_gid = (select order_release_gid from order_movement where shipment_gid = sml.shipment_gid) and scp_deleted <> 'Y') where sml.order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid = '"+ newSdlLine.shipping_advice_line_gid +"')"
                  // logmsg("====fahuotongzhi-tongbu===smlFreeUpdateServiceSql====" + smlFreeUpdateServiceSql);
                  // $.queryService.jdbcTemplate.update(smlFreeUpdateServiceSql)
                  //240319 END
                }
                //240319 START GAOYANG 批处理上方循环内更新语句
                // 更新免费片数和总功率
                var batch_update_free_obl_sql = "update tri_order_base_line a set a.free_qty = (select b.free_qty from tri_shipping_advice_line_api b where a.shipping_advice_line_gid = b.shipping_advice_line_gid and rownum < 2) where a.is_free_qty = '1' and a.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and EXISTS (SELECT 1 FROM tri_shipping_advice_line_api b WHERE b.shipping_advice_line_gid = a.shipping_advice_line_gid)";
                logmsg("==========batch_update_free_obl_sql==========" + batch_update_free_obl_sql);
                $.queryService.jdbcTemplate.update(batch_update_free_obl_sql)
                // 更新obl/ob总功率
                var batch_update_totalmw_obl_sql = "update tri_order_base_line set total_w = power*qty where shipping_advice_line_gid in ("+ list_u_no_qty_str +")";
                logmsg("==========batch_update_totalmw_obl_sql==========" + batch_update_totalmw_obl_sql);
                $.queryService.jdbcTemplate.update(batch_update_totalmw_obl_sql)
                var batch_update_totalmw_ob_sql = "update tri_order_base ob set ob.free_qty = (select sum(free_qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.power = (select sum(total_w) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.total_mw = (select sum(total_w)/1000000 from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.qty = (select sum(qty) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y'), ob.pallets = (select sum(pallets) from tri_order_base_line where order_base_gid = ob.order_base_gid and scp_deleted <> 'Y') where ob.order_base_gid in (select order_base_gid from tri_order_base_line where shipping_advice_line_gid in ("+ list_u_no_qty_str +"))";
                logmsg("==========batch_update_totalmw_ob_sql==========" + batch_update_totalmw_ob_sql);
                $.queryService.jdbcTemplate.update(batch_update_totalmw_ob_sql)
                // 处理运输订单及明细
                // var batch_orlUpdateServiceSql = "merge into order_release_line a using (select d.packaged_item_gid,b.lot_no,b.reservoir_area,b.power,'U' as scp_deleted,c.order_base_line_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) t on (t.order_base_line_gid = a.obl_gid and a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +"))) when matched then update set a.INITIAL_ITEM_GID = t.packaged_item_gid,a.PACKAGED_ITEM_GID = t.packaged_item_gid,a.ATTRIBUTE3 = t.lot_no,a.ATTRIBUTE5 = t.power,a.put_away_zone = t.reservoir_area,a.scp_deleted = t.scp_deleted"
                // logmsg("====fahuotongzhi-tongbu===batch_orlUpdateServiceSql====" + batch_orlUpdateServiceSql);
                // $.queryService.jdbcTemplate.update(batch_orlUpdateServiceSql)
                var batch_orlUpdateServiceSql = "update order_release_line a set a.scp_deleted = 'U',"+
                "a.INITIAL_ITEM_GID = (select d.packaged_item_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                "a.PACKAGED_ITEM_GID = (select d.packaged_item_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                "a.ATTRIBUTE3 = (select b.lot_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                "a.ATTRIBUTE5 = (select b.power from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid),"+
                "a.put_away_zone = (select b.reservoir_area from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"+
                " where a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"
                logmsg("====fahuotongzhi-tongbu===batch_orlUpdateServiceSql====" + batch_orlUpdateServiceSql);
                $.queryService.jdbcTemplate.update(batch_orlUpdateServiceSql)
                // 更新免费片数
                // var batch_orlFreeUpdateServiceSql = "merge into order_release_line a using (select b.free_qty,c.order_base_line_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) t on (t.order_base_line_gid = a.obl_gid and a.is_free_qty = '1' and a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +"))) when matched then update set a.free_qty = t.free_qty"
                // logmsg("====fahuotongzhi-tongbu===batch_orlFreeUpdateServiceSql====" + batch_orlFreeUpdateServiceSql);
                // $.queryService.jdbcTemplate.update(batch_orlFreeUpdateServiceSql)
                var batch_orlFreeUpdateServiceSql = "update order_release_line a set"+
                " a.free_qty = (select b.free_qty from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"+
                " where a.obl_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.obl_gid = c.order_base_line_gid)"
                logmsg("====fahuotongzhi-tongbu===batch_orlFreeUpdateServiceSql====" + batch_orlFreeUpdateServiceSql);
                $.queryService.jdbcTemplate.update(batch_orlFreeUpdateServiceSql)
                // 处理运单及明细
                // var batch_smlUpdateServiceSql = "merge into tri_shipment_line a using (select d.packaged_item_gid,b.type,b.lot_no,b.reservoir_area,b.power,b.current_grading,b.so,b.so_line_no,b.gpi_no,b.customer_pi_number,'U' as scp_deleted,c.order_base_line_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) t on (t.order_base_line_gid = a.order_base_line_gid and a.order_base_line_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +"))) when matched then update set a.packaged_item_gid = t.packaged_item_gid,a.packaged_item_xid = t.type,a.lot_no = t.lot_no,a.power = t.power,a.current_grading = t.current_grading,a.so = t.so,a.so_line_no = t.so_line_no,a.gpi_no = t.gpi_no,a.customer_pi_number = t.customer_pi_number,a.put_away_zone = t.reservoir_area,a.scp_deleted = t.scp_deleted"
                // logmsg("====fahuotongzhi-tongbu===batch_smlUpdateServiceSql====" + batch_smlUpdateServiceSql);
                // $.queryService.jdbcTemplate.update(batch_smlUpdateServiceSql)
                var batch_smlUpdateServiceSql = "update tri_shipment_line a set "+
                " a.packaged_item_gid = (select d.packaged_item_gid from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.packaged_item_xid = (select b.type from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.lot_no = (select b.lot_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.power = (select b.power from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.current_grading = (select b.current_grading from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.so = (select b.so from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.so_line_no = (select b.so_line_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.gpi_no = (select b.gpi_no from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.customer_pi_number = (select b.customer_pi_number from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.put_away_zone = (select b.reservoir_area from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid),"+
                " a.scp_deleted = 'U'"+
                " where a.order_base_line_gid in (select obl.order_base_line_gid from tri_order_base_line obl where obl.shipping_advice_line_gid in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_shipping_advice_line_api b left join tri_order_base_line c on b.shipping_advice_line_gid = c.shipping_advice_line_gid left join packaged_item d on d.packaged_item_xid =upper(b.type) where b.shipping_advice_line_gid in ("+ list_u_no_qty_str +") and a.order_base_line_gid = c.order_base_line_gid)"
                logmsg("====fahuotongzhi-tongbu===batch_smlUpdateServiceSql====" + batch_smlUpdateServiceSql);
                $.queryService.jdbcTemplate.update(batch_smlUpdateServiceSql)
                // 更新免费片数
                var batch_smlFreeUpdateServiceSql = "update tri_shipment_line sml set sml.free_qty = (select free_qty from order_release_line where obl_gid = sml.order_base_line_gid and order_release_gid = (select order_release_gid from order_movement where shipment_gid = sml.shipment_gid) and scp_deleted <> 'Y') where sml.order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid in ("+ list_u_no_qty_str +"))"
                logmsg("====fahuotongzhi-tongbu===batch_smlFreeUpdateServiceSql====" + batch_smlFreeUpdateServiceSql);
                $.queryService.jdbcTemplate.update(batch_smlFreeUpdateServiceSql)
                //240319 END
                if (sal_gids.length){
                    var ob_gids=$.queryService.select("order_base_line").in("shipping_advice_line_gid",sal_gids).findAll("order_base_gid")
                    if(ob_gids.length){
                        var ob_gid_list=common.arrayList()
                        ob_gids.forEach(function (ob) {
                            ob_gid_list.add(ob.order_base_gid)
                        })
                        order_base_gid_list.addAll(ob_gid_list);
                        //使用对应的基础订单号查询对应的运单信息
                        var shipments= $.queryService.select("shipment_query").in("order_base_gid",ob_gid_list).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
                        if (shipments.length){
                            //重新调用装车计划接口
                            common.resolve_loading_plan_result($,shipments)
                        }
                    }
                }

              }
              // c、有数量变更--原单据打上删除标记，柜信息行id更新为取消+原id，并更新后续单据的关联id和打上删除标记；新增插表
              if (list_u_qty.length > 0) {
                var sal_gids=common.arrayList()
                var updateListUQtySdlGidStr = ''
                for (var i = 0; i < list_u_qty.length; i++) {
                  sal_gids.add(list_u_qty[i].shipping_advice_line_gid)
                  if (updateListUQtySdlGidStr == '') {
                    updateListUQtySdlGidStr = "'" + list_u_qty[i].shipping_advice_line_gid + "'";
                  }else {
                    updateListUQtySdlGidStr = updateListUQtySdlGidStr + ",'" + list_u_qty[i].shipping_advice_line_gid + "'";
                  }
                  var shipping_advice_line_xid_delete_id=$.businessNumberService.generateByCode("shipping_advice_line_xid_delete")
                  var deleteListUQtySql = "update tri_shipping_advice_line set shipping_advice_line_gid = 'TRINA.作废"+ shipping_advice_line_xid_delete_id + '-' + list_u_qty[i].shipping_advice_line_xid +"',shipping_advice_line_xid = '作废"+ shipping_advice_line_xid_delete_id + '-' + list_u_qty[i].shipping_advice_line_xid +"' where shipping_advice_line_gid = 'TRINA.作废"+ list_u_qty[i].shipping_advice_line_xid +"'"
                  logmsg("====fahuotongzhi-tongbu===deleteListUQtySql====" + deleteListUQtySql);
                  $.queryService.jdbcTemplate.update(deleteListUQtySql)
                  var deleteListUQtyOblSql = "update tri_order_base_line set shipping_advice_line_gid = 'TRINA.作废"+ shipping_advice_line_xid_delete_id + '-' + list_u_qty[i].shipping_advice_line_xid +"' where shipping_advice_line_gid = 'TRINA.作废"+ list_u_qty[i].shipping_advice_line_xid +"'"
                  logmsg("====fahuotongzhi-tongbu===deleteListUQtyOblSql====" + deleteListUQtyOblSql);
                  $.queryService.jdbcTemplate.update(deleteListUQtyOblSql)
                }
                var updateListUQtySmlSql = "update tri_shipment_line set scp_deleted = 'Y' where order_base_line_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +"))";
                var updateListUQtyOrlSql = "update order_release_line set scp_deleted = 'Y' where obl_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +"))";
                var updateListUQtyOblSql = "update tri_order_base_line set scp_deleted = 'Y',shipping_advice_line_gid = 'TRINA.作废'||replace(shipping_advice_line_gid,'TRINA.') where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +")";
                var updateListUQtySql = "update tri_shipping_advice_line set shipping_advice_line_gid = 'TRINA.作废'||shipping_advice_line_xid,shipping_advice_line_xid = '作废'||shipping_advice_line_xid,scp_deleted = 'Y' where shipping_advice_line_gid in ("+ updateListUQtySdlGidStr +")"
                logmsg("====fahuotongzhi-tongbu===updateListUQtySmlSql====" + updateListUQtySmlSql);
                logmsg("====fahuotongzhi-tongbu===updateListUQtyOrlSql====" + updateListUQtyOrlSql);
                logmsg("====fahuotongzhi-tongbu===updateListUQtyOblSql====" + updateListUQtyOblSql);
                logmsg("====fahuotongzhi-tongbu===updateListUQtySql====" + updateListUQtySql);
                $.queryService.jdbcTemplate.update(updateListUQtySmlSql)
                $.queryService.jdbcTemplate.update(updateListUQtyOrlSql)
                $.queryService.jdbcTemplate.update(updateListUQtyOblSql)
                $.queryService.jdbcTemplate.update(updateListUQtySql)

                for (var i = 0; i < list_u_qty.length; i++) {
                  list_u_qty[i].is_scp_update='1'
                  $.queryService.insert("shipping_advice_line", list_u_qty[i]);
                }
                if (sal_gids.length){
                      var ob_gids=$.queryService.select("order_base_line").in("shipping_advice_line_gid",sal_gids).findAll("order_base_gid")
                      if(ob_gids.length){
                          var ob_gid_list=common.arrayList()
                          ob_gids.forEach(function (ob) {
                              ob_gid_list.add(ob.order_base_gid)
                          })
                          order_base_gid_list.addAll(ob_gid_list);
                          //使用对应的基础订单号查询对应的运单信息
                          var shipments= $.queryService.select("shipment_query").in("order_base_gid",ob_gid_list).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
                          if (shipments.length){
                              //重新调用装车计划接口
                              common.resolve_loading_plan_result($,shipments)
                          }
                      }
                }
              }
            }


            //更新基础订单状态
            if (order_base_gid_list.length > 0) {
              var order_base_gid_str = '';
              for (var ii = 0; ii < order_base_gid_list.length; ii++) {
                if (ii == 0) {
                  order_base_gid_str = "'" + order_base_gid_list[0] + "'";
                }else {
                  order_base_gid_str = order_base_gid_str + ",'" + order_base_gid_list[ii] + "'";
                }
              }
              if (order_base_gid_str != '') {
                var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,order_base_gid from tri_order_base_line where scp_deleted!='Y' and order_base_gid in ("+ order_base_gid_str +") group by order_base_gid";
                logmsg("======select_obl_sql======" + select_obl_sql);
                var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
                logmsg("======select_obl_list======" + select_obl_list);
                for (var iii = 0; iii < select_obl_list.length; iii++) {
                  if (select_obl_list[iii].unreleased_sum == 0) {
                    // 全部发放
                    $.queryService.createUpdate("order_base").eq("order_base_gid",select_obl_list[iii].order_base_gid).set("status","released").update();
                  }else if (parseFloat(select_obl_list[iii].qty_sum.toString()) > parseFloat(select_obl_list[iii].unreleased_sum.toString())) {
                    // 部分发放
                    $.queryService.createUpdate("order_base").eq("order_base_gid",select_obl_list[iii].order_base_gid).set("status","partial_released").update();
                  }else {
                    // 取消发放
                    $.queryService.createUpdate("order_base").eq("order_base_gid",select_obl_list[iii].order_base_gid).set("status","release_cancel").update();
                  }
                }
              }
            }
            //更新发货通知头状态
            if (check_list[0].status != 'new') {
              var select_sd_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,sum(released_pallets) as released_sum1,sum(unreleased_pallets) as unreleased_sum1,sum(pallets) as pallets_sum from tri_shipping_advice_line where shipping_advice_gid = 'TRINA."+key +"' and scp_deleted <> 'Y'";
              logmsg("======select_sd_sql======" + select_sd_sql);
              var select_sd_list = $.queryService.jdbcTemplate.queryForList(select_sd_sql);
              logmsg("======select_sd_list======" + select_sd_list);
              if (scpStrIsNullOrEmpty(select_sd_list[0].released_sum.toString())) {
                //发放总数为0或为空-取消发放/未发放
                shipping_advice_map.status="release_cancel";
              }else if (scpStrIsNullOrEmpty(select_sd_list[0].unreleased_sum.toString())) {
                //未发放总数为0或为空-全部发放
                shipping_advice_map.status="released";
              }else {
                //发放总数不为0或不为空，且，未发放总数不为0或不为空--部分发放
                shipping_advice_map.status="partial_released";
              }
            }
            if(shipping_advice_line_list.length){
              shipping_advice_map.total_qty=shipping_advice_line_list[0].total_qty
              shipping_advice_map.qty=shipping_advice_line_list[0].total_qty
              shipping_advice_map.ctr=shipping_advice_line_list[0].ctr
              shipping_advice_map.is_changed = '1';
              shipping_advice_map.scp_change_status=scp_change_status
            }
            shipping_advice_map.put("is_scp_update","1")
            for (var i = 0; i < shipping_advice_line_list.length; i++) {
                  // 230719 gaoyang 更新头上的目的港、贸易条款信息
                  if (!_isNullOrEmpty(shipping_advice_line_list[i].destination_port)) {
                      shipping_advice_map.put("destination_port",shipping_advice_line_list[i].destination_port)
                  }
                  if (!_isNullOrEmpty(shipping_advice_line_list[i].customer_inco_term_gid)) {
                      shipping_advice_map.put("customer_inco_term_gid",shipping_advice_line_list[i].customer_inco_term_gid)

                  }
                  if (!_isNullOrEmpty(shipping_advice_line_list[i].inco_term_gid)) {
                      shipping_advice_map.put("inco_term_gid",shipping_advice_line_list[i].inco_term_gid)
                  }
            }
            $.queryService.update("shipping_advice", shipping_advice_map);

            // 230712 gaoyang 改单逻辑调整，注释原逻辑
            // // 3.2.2、更新
            // // 3.2.2.1、校验明细数据是否为原始数据行，是则报错，否则继续处理
            // // if (line_check_list1.size() <= 0) {
            // //   throw '根据行号未查询到发货通知明细数据，请联系业务处理'
            // // }else if (line_check_list1.size() == 1) {
            // //   if (line_check_list1[0].is_orig == '1' || line_check_list1[0].is_orig == 1) {
            // //     throw '根据行号查询到的发货通知明细，为原始发货通知行，请检查接口同步标识是否为I，或联系业务人员处理'
            // //   }
            // // }
            // // 230425 gaoyang 检查是否存在基础订单，是则更新基础订单明细
            // var check_ob_sql = "select order_base_gid,order_base_xid from tri_order_base where shipping_advice_gid = 'TRINA."+ key +"'";
            // logmsg("============check_ob_sql===========" + check_ob_sql);
            // var check_ob_list = $.queryService.jdbcTemplate.queryForList(check_ob_sql)
            // logmsg("============check_ob_list===========" + check_ob_list);
            // var or_flag = false;
            // var bs_flag = false;
            // if (check_ob_list.length > 0) {
            //   //检查是否存在运输订单和运单
            //   var check_or_sql = "select count(1) as countt from order_release where ob_gid in (select order_base_gid from tri_order_base where shipping_advice_gid = 'TRINA."+ key +"')";
            //   var check_or_list = $.queryService.jdbcTemplate.queryForList(check_or_sql);
            //   if (check_or_list[0].countt > 0) {
            //     or_flag = true;
            //   }
            //   var check_bs_sql = "select count(1) as countt from shipment where order_base_gid in (select order_base_gid from tri_order_base where shipping_advice_gid = 'TRINA."+ key +"')";
            //   var check_bs_list = $.queryService.jdbcTemplate.queryForList(check_bs_sql);
            //   if (check_bs_list[0].countt > 0) {
            //     bs_flag = true;
            //   }
            // }
            // var shipping_advice_line_list = common.arrayList();
            // if (line_check_list2.size() > 0) {
            //   shipping_advice_line_list = createShippingAdviceSoLinesInsertMap($,lines_data, "TRINA." + key, check_list[0].sales_area, check_list[0].customer,line_check_list2);
            // }else {
            //   throw '根据行号未查到原始行数据，请检查是否需要通过发货通知同步接口更新，或联系业务人员处理'
            // }
            // logmsg("=========shipping_advice_line_list==========" + shipping_advice_line_list);
            //
            // // 校验
            // if (check_ob_list.length > 0 && shipping_advice_line_list.length != line_check_list1.length) {
            //   throw '发货通知明细条数与现有发货通知明细不一致，且发货通知已发放，请联系业务人员处理'
            // }
            // var lot_check_id = 0
            // for (var i = 0; i < shipping_advice_line_list.length; i++) {
            //   for (var j = 0; j < line_check_list1.length; j++) {
            //     if (line_check_list1[j].shipping_advice_line_gid == shipping_advice_line_list[i].shipping_advice_line_gid) {
            //       lot_check_id++;
            //     }
            //   }
            // }
            // if (lot_check_id != line_check_list1.length) {
            //   //有新增删除的情况--删除新增
            //   if (check_ob_list.length > 0) {
            //     throw '发货通知行id为' + key + '的通知已发放，且要更新的明细中的柜信息行号有变更，请联系业务人员取消发放'
            //   }
            // }
            // //校验是否存在重复明细
            // var repeat=check_exist_repeat_lot_line($,shipping_advice_line_list,sync_identifier)
            // if (repeat){
            //     throw '发货通知id为' + key + '的明细存在柜信息行号重复,请检查'
            // }
            // if (bs_flag) {
            //   throw '发货通知id为' + key + '已发放成运单，不可更新';
            // }
            //
            // // 3.2.2.2、不是原始数据行，则判断总数量是否一致，否则(检查发货通知是否已发放，是则报错，否则继续)，是则继续
            // if (shipping_advice_line_list[0].total_qty != line_check_list2[0].total_qty) {
            //   // 不一致
            //   if (check_list[0].status != 'new' && check_list[0].status != 'release_cancel') {
            //     throw '总片数跟现有数据上不一致，且发货通知已发放，请联系业务人员处理'
            //   }
            //   line_check_list2[0].total_qty = shipping_advice_line_list[0].total_qty;
            //   $.queryService.update("shipping_advice_line2",line_check_list2[0],"total_qty");
            // }
            // // 3.2.2.3、总数量一致，则清空发货通知明细数据，并新增接口传来的数据
            // // $.queryService.delete("shipping_advice_line",line_check_list1);
            // var delete_sql = "delete from tri_shipping_advice_line where shipping_advice_gid = 'TRINA."+ key +"'";
            // logmsg("===========delete_sql=========" + delete_sql);
            // $.queryService.jdbcTemplate.update(delete_sql);
            // var head_free_qty = 0;
            // for (var i = 0; i < shipping_advice_line_list.length; i++) {
            //   shipping_advice_line_list[i].unreleased_qty=shipping_advice_line_list[i].qty
            //   shipping_advice_line_list[i].released_qty=0
            //   if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].free_qty)) {
            //     head_free_qty = head_free_qty + parseInt(shipping_advice_line_list[i].free_qty);
            //   }
            //   if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].pallets)&&!scpStrIsNullOrEmpty(shipping_advice_line_list[i].qty_per_pallet)&&shipping_advice_line_list[i].pallets>0&&shipping_advice_line_list[i].qty_per_pallet>0){
            //       shipping_advice_line_list[i].unreleased_pallets=shipping_advice_line_list[i].pallets
            //       shipping_advice_line_list[i].released_pallets=0
            //   }else{
            //       shipping_advice_line_list[i].unreleased_pallets=0
            //       shipping_advice_line_list[i].released_pallets=0
            //   }
            // }
            // $.queryService.batchInsert("shipping_advice_line",shipping_advice_line_list);
            // check_list[0].qty = shipping_advice_line_list[0].total_qty;
            // check_list[0].ctr = shipping_advice_line_list[0].ctr;
            // check_list[0].free_qty = shipping_advice_line_list[0].head_free_qty;
            // check_list[0].is_changed = '1';
            // $.queryService.update("shipping_advice",check_list[0],"qty","ctr","is_changed","order_type","free_qty");
            // if (check_ob_list.length > 0) {
            //   //已生成基础订单-更新对应柜号
            //   var shipping_advice_line_gid_str = "";
            //   for (var k = 0; k < shipping_advice_line_list.length; k++) {
            //     if (shipping_advice_line_gid_str == "") {
            //       shipping_advice_line_gid_str = shipping_advice_line_list[k].shipping_advice_line_gid;
            //     }else {
            //       shipping_advice_line_gid_str = shipping_advice_line_gid_str + "','" + shipping_advice_line_list[k].shipping_advice_line_gid;
            //     }
            //   }
            //   var update_obl_sql = "update tri_order_base_line obl set obl.lot_no = (select sdl.lot_no from tri_shipping_advice_line sdl where sdl.shipping_advice_line_gid = obl.shipping_advice_line_gid) where obl.shipping_advice_line_gid in ('"+ shipping_advice_line_gid_str +"')";
            //   logmsg("==========update_obl_sql==========" + update_obl_sql);
            //   $.queryService.jdbcTemplate.update(update_obl_sql);
            //   if (or_flag) {
            //     var update_or_sql = "update order_release_line orl set orl.attribute3 = (select obl.lot_no from tri_order_base_line obl where obl.order_base_line_gid = orl.obl_gid) where orl.obl_gid in (select order_base_line_gid from tri_order_base_line where shipping_advice_line_gid in ('"+ shipping_advice_line_gid_str +"'))"
            //     logmsg("==========update_or_sql==========" + update_or_sql);
            //     $.queryService.jdbcTemplate.update(update_or_sql);
            //   }else {
            //     // 未发放运输订单
            //     // 已生成基础订单
            //     $.queryService.delete("order_base_line").eq("order_base_gid",check_ob_list[0].order_base_gid).eq("shipping_advice_gid","TRINA."+key).execute();
            //     // 插入基础订单明细
            //     var total_map = common.createOrderBaseLine($,shipping_advice_line_list,check_ob_list[0].order_base_xid,check_list[0].order_type,check_list[0].customer,null,true);
            //     // 更新基础订单头的总功率和总片数
            //     var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
            //     var ob_update = $.queryService.createUpdate("order_base").eq("order_base_xid",check_ob_list[0].order_base_xid).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("inco_term_gid",shipping_advice_line_list[0].inco_term_gid).set("customer_inco_term_gid",shipping_advice_line_list[0].customer_inco_term_gid).set("clearing_company",shipping_advice_line_list[0].ac_set);
            //     if (shipping_advice_line_list[0].inco_term_gid != 'FCA') {
            //       ob_update.set("port_of_dis_location_gid",shipping_advice_line_list[0].destination_port_gid);
            //     }
            //     if (check_list[0].order_type.indexOf('国内组件') >= 0) {
            //       // 始发地
            //       var source_sql = "select location_gid from location where location_xid = (select replace(city,'市','') from location where location_gid = '"+ shipping_advice_line_list[0].reservoir_area_gid +"')";
            //       var source_list = $.queryService.jdbcTemplate.queryForList(source_sql);
            //       logmsg("=============source_sql=============" + source_sql);
            //       logmsg("=============source_list=============" + source_list);
            //       if (source_list.size() > 0) {
            //         ob_update.set("source_location_gid",source_list[0].location_gid);  //库区城市-始发地
            //       }else {
            //         ob_update.set("source_location_gid",shipping_advice_line_list[0].reservoir_area_gid);  //库区-始发地
            //       }
            //     }else {
            //       ob_update.set("source_location_gid",shipping_advice_line_list[0].reservoir_area_gid);  //库区-始发地
            //     }
            //     ob_update.set("dest_location_gid",shipping_advice_line_list[0].dest_location_gid);  //目的地
            //     ob_update.set("port_of_load_location_gid",shipping_advice_line_list[0].port_of_load_location_gid);  //始发港-起运港
            //     ob_update.set("equipment_group_gid","TRINA."+shipping_advice_line_list[0].max_model);  //车型-最大车型
            //     ob_update.update();
            //   }
            // }
          }
        }else if("D".equals(sync_identifier)){
          //删除
          throw '请通过发货通知同步接口删除'
        }else {
          throw '同步标识错误'
        }
      }

      //构造返回数据
      data.put("shipping_advice_id",shipping_advice_id);
      data.put("type",'S');
      data.put("message", 'success');

      result.put("result", data)
      var response_data = common.toJson(result)
      logmsg("=========json=========" + response_data);
      interface_log_map.put("interface_status","10");	//接口状态-正常
      responseData.setCode("200");
      responseData.setMessageType("success");
      responseData.setMessage("调用成功");
    } catch (e) {
        //构造返回数据
        data.put("shipping_advice_id",shipping_advice_id);
        data.put("type","F");
        data.put("message", e);

        result.put("result", data)
        var response_data = common.toJson(result)
        logmsg("======catch===json=========" + response_data);
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode("400");
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    //插入日志表2
    try {
      interface_log_map.put("interface_code","shippingAdviceInnerSo");	//接口代码
      interface_log_map.put("interface_name","内部SO更新接口");	//接口描述
      interface_log_map.put("interface_type","HTTP");	//接口类型
      interface_log_map.put("external_system","SCP");	//外部系统
      interface_log_map.put("interface_way","接收");	//接口方式
      interface_log_map.put("request_data",bodyJson);	//请求报文
      interface_log_map.put("response_data",response_data);	//响应报文
      $.queryService.insert("interface_log",interface_log_map);
    } catch (e) {
      // responseData.setCode("400");
      // responseData.setMessageType("fail");
      // responseData.setMessage('日志表插入失败，请稍后重试');
      logmsg("==========shippingAdviceSync====日志表插入失败，请稍后重试====" + e)
    }
    logmsg("==========shipping_advice_inner_SO====结束====")
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.shippingAdviceInnerSo.user = 'TRINA.IT'

//运输节点反馈接口select方法
common.get_transportation_node_information = function($, select) {
    var datas = $.queryService.select("").findAll();
    logmsg("======get_transportation_node_information======" + datas.length);
    if(datas!=null && datas.size()>0){
        return datas
    }else{
        return null
    }
}
//运输节点反馈接口data转化jsonObject方法
common.build_transportation_node_information_ReturnJsonObject = function(datas){
    logmsg("=======build_transportation_node_information_ReturnJsonObject=======" + datas)
    var json_data = common.arrayList();
    datas.forEach(function(data){
        var c_map = common.hashMap(
            "sync_identifier",'I',  //同步标识
            "delivery_plan_id",data.delivery_plan_id, //发货通知id
            "node_status",data.node_status, //节点状态
            "node_time",data.node_time, //节点时间
            "blno",data.blno, //提单号
            "carrier_code",data.carrier_code, //承运商
            "ship_name_voyage",data.ship_name_voyage, //船名航次
            "ft",data.ft, //FT
            "plan_pick_time",data.plan_pick_time, //预计提货时间
            "plan_departure_time",data.plan_departure_time, //预计离港日期
            "plan_arrive_time",data.plan_arrive_time, //预计到达日期
            "source_port",data.source_port, //始发港
            "destination_port",data.destination_port, //目的港
            "actual_pickup_time",data.actual_pickup_time, //实际提货时间
            "actual_shipment_time",data.actual_shipment_time, //实际装船时间
            "actual_sailing_time",data.actual_sailing_time, //实际开船时间
            "actual_arrive_time",data.actual_arrive_time, //实际到岗时间
            "piece_number",data.piece_number, //片数
            "remark",data.remark, //备注
            "atteibute1","",  //预留字段1
            "atteibute2","",  //预留字段2
            "atteibute3","",  //预留字段3
            "atteibute4","",  //预留字段4
            "atteibute5","",  //预留字段5
            "atteibute6","",  //预留字段6
            "atteibute7","",  //预留字段7
            "atteibute8","",  //预留字段8
            "atteibute9","",  //预留字段9
            "atteibute10",""  //预留字段10
        )
        json_data.add(c_map)
    })
    var json_map = common.hashMap();
    // logmsg("=====json_data========" + json_data)
    json_map.put("ecCompanyId","CAE")
    json_map.put("msgFormat","2")
    json_map.put("logistics_interface",json_data)
    var json = common.toJson(json_map)
    // logmsg("====json=======" + json)
    return json;
}
//运输节点反馈接口返回数据处理方法
common.transportation_node_information_return_result = function($,resultData,map){
    logmsg("=====运输节点反馈接口请求参数==========" + resultData);
    logmsg("=====运输节点反馈接口返回数据===============" + map);
    var interface_log_map = common.hashMap();
    if(map.code=='200'){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",map.msg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","");	//接口代码
    interface_log_map.put("interface_name","运输节点反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SCP");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",resultData);	//请求报文
    interface_log_map.put("response_data",map);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
}

//判断list是否为空
function scpapiListIsNullOrEmpty(list) {
  if (list == null || list.size() <= 0) {
    return true;
  }else {
    return false;
  }
}

//创建发货通知map
function createShippingAdviceMap($,item) {
  logmsg("===item为"+common.toJson(item))
  var map = common.hashMap();
  map.put("shipping_advice_gid","TRINA."+item.shipping_advice_line_id);
  map.put("shipping_advice_xid",item.shipping_advice_line_id);
  map.put("shipping_advice_id",item.shipping_advice_id);
  map.put("rr_quarter",common.isNullOrEmpty(item.rr_quarter)?null:item.rr_quarter);
  map.put("channel",item.channel);
  map.put("create_date",common.isNullOrEmpty(item.create_date)?null:item.create_date);  //创建日期
  map.put("region",common.isNullOrEmpty(item.region)?null:item.region);
  map.put("salesman_responsible_area",common.isNullOrEmpty(item.salesman_responsible_area)?null:item.salesman_responsible_area); //销售负责区域
  map.put("customer",common.isNullOrEmpty(item.customer)?null:item.customer);  //客户名称
  map.put("pi_number",item.pi_no);
  map.put("plan_arrange_date",item.plan_release_date); //计划放货日期
  map.put("saler",common.isNullOrEmpty(item.salesperson)?null:item.salesperson);
  map.put("data_source","interface");
  map.put("order_type",item.order_type);
  map.put("log_work_group",item.log_work_group);//物流工作组
  map.put("sales_area",item.sales_area);//销售区域
  map.put("power",common.isNullOrEmpty(item.power) ? 0 : item.power);//总功率
  map.put("total_mw",common.isNullOrEmpty(item.total_mw) ? 0 : item.total_mw);//总兆瓦
  map.put("free_qty",common.isNullOrEmpty(item.free_qty) ? 0 : item.free_qty);//免费片数
  map.put("terminal_customer",common.isNullOrEmpty(item.terminal_customer)?null:item.terminal_customer); //终端客户
  map.put("remark",common.isNullOrEmpty(item.description)?null:item.description); //备注
  return map;
}

//创建发货通知明细map
function createShippingAdviceLinesMap($,lines_date,shipping_advice_gid,region,customer,sync_identifier) {
  var lines = common.arrayList();
  var qty_check = 0;
  var total_qty_check = 0;
  lines_date.forEach(function(line){
    var map = common.hashMap();
    if(common.isNullOrEmpty(line.lot_line_id)){
        //没有lotid的情况，仅允许传输一条数据
        if (lines_date.length > 1) {
          throw 'lot后置的情况，仅允许传输一条明细数据'
        }
        //如果lot行号没有,则使用业务编号生成
        line.lot_line_id=$.businessNumberService.generateByCode("shipping_advice_line_xid")
        line.is_orig='1'
    }else{
        line.is_orig='0'
    }
    map.put("shipping_advice_line_gid", "TRINA."+line.lot_line_id);
    map.put("shipping_advice_line_xid", line.lot_line_id);
    map.put("shipping_advice_gid",shipping_advice_gid);
    map.put("is_orig", line.is_orig);
    map.put("ori_receiving_warehouse", common.isNullOrEmpty(line.ori_receiving_warehouse)?null:line.ori_receiving_warehouse); //原始收货仓库
    map.put("out_so", common.isNullOrEmpty(line.out_so)?null:line.out_so);
    map.put("out_so_line_no", common.isNullOrEmpty(line.out_so_line_no)?null:line.out_so_line_no);
    map.put("so", common.isNullOrEmpty(line.so)?null:line.so);
    map.put("so_line_no", common.isNullOrEmpty(line.so_line_no)?null:line.so_line_no);
    map.put("sales_path", common.isNullOrEmpty(line.transaction_path)?null:line.transaction_path); //交易路径-销售路径-发货路径
    map.put("inco_term_gid", line.inco_term);
    map.put("customer_inco_term_gid", line.customer_inco_term);
    map.put("acid", common.isNullOrEmpty(line.acid)?null:line.acid); //埃及海关要求
    map.put("fob", common.isNullOrEmpty(line.fob_forwarder)?null:line.fob_forwarder); //FOB代理
    map.put("required_delivery_date", common.isNullOrEmpty(line.delivery_required_date)?null:line.delivery_required_date); //要求交货日期
    map.put("sign", common.isNullOrEmpty(line.consignee)?null:line.consignee);  //签收人
    map.put("tel", common.isNullOrEmpty(line.contact)?null:line.contact); //联系方式
    map.put("max_model", common.isNullOrEmpty(line.max_model)?null:line.max_model);
    map.put("arrival_quantity", common.isNullOrEmpty(line.arrival_quantity)?null:line.arrival_quantity); //每天到货量
    map.put("is_mixed", common.isNullOrEmpty(line.is_mixed)?null:line.is_mixed);
    map.put("reservoir_area", common.isNullOrEmpty(line.reservoir_area)?null:line.reservoir_area); //库区
    map.put("reservoir_area_gid", common.isNullOrEmpty(line.reservoir_area)?null:"TRINA."+line.reservoir_area); //库区GID
    map.put("ac_set", common.isNullOrEmpty(line.ac_set) ? null : line.ac_set);
    map.put("bonded_status", common.isNullOrEmpty(line.bonded_status)?null:line.bonded_status);
    map.put("gpi_no", common.isNullOrEmpty(line.gpi_no) ? null : line.gpi_no);
    map.put("lot_no", common.isNullOrEmpty(line.lot_no)?null:line.lot_no);
    map.put("ctr", common.isNullOrEmpty(line.ctr)?null:line.ctr);
    map.put("total_qty", common.isNullOrEmpty(line.total_qty)?null:line.total_qty);
    total_qty_check = line.total_qty;
    map.put("type", common.isNullOrEmpty(line.type)?null:line.type.trim()); //产品族-产品
    map.put("power", common.isNullOrEmpty(line.power)?0:line.power);
    map.put("qty", common.isNullOrEmpty(line.qty)?0:line.qty);
    map.put("actual_source_location", common.isNullOrEmpty(line.actual_source_location)?null:line.actual_source_location); //实际发货区域
    map.put("busbar", common.isNullOrEmpty(line.busbar)?null:line.busbar);
    map.put("color", common.isNullOrEmpty(line.color)?null:line.color);
    map.put("current_grading", common.isNullOrEmpty(line.current_grading)?null:line.current_grading); //电流分档
    map.put("terminal", common.isNullOrEmpty(line.terminal)?null:line.terminal); //端子
    map.put("pcs_source", common.isNullOrEmpty(line.pcs_source)?null:line.pcs_source); //片源
    map.put("remark", common.isNullOrEmpty(line.remark)?null:line.remark);
    map.put("inbound_pi", common.isNullOrEmpty(line.inbound_pi)?null:line.inbound_pi);
    map.put("receiving_province", common.isNullOrEmpty(line.receiving_province)?null:line.receiving_province);
    map.put("receiving_city", common.isNullOrEmpty(line.receiving_city)?null:line.receiving_city);
    map.put("destination", common.isNullOrEmpty(line.destination)?null:line.destination);
    map.put("qty_per_pallet", common.isNullOrEmpty(line.qty_per_pallet)?0:line.qty_per_pallet);
    map.put("pallets", common.isNullOrEmpty(line.pallets)?0:line.pallets);
    map.put("package", common.isNullOrEmpty(line.package)?null:line.package);
    map.put("free_qty", common.isNullOrEmpty(line.free_qty)?null:line.free_qty);
    map.put("reservoir_area_code", line.reservoir_area_code);
    map.put("warehouse_id", line.warehouse_id);
    map.put("warehouse_name", line.warehouse_name);
    map.put("bu", common.isNullOrEmpty(line.bu) ? null : line.bu);
    map.put("single_left_piece", common.isNullOrEmpty(line.single_left_piece)?0:line.single_left_piece);
    map.put("unreleased_pallets",common.isNullOrEmpty(line.unreleased_pallets)?0:line.unreleased_pallets);
    map.put("released_pallets",common.isNullOrEmpty(line.released_pallets)?0:line.released_pallets);
    map.put("destination_port", common.isNullOrEmpty(line.port)?null:line.port); // Port(海外)-目的港
    map.put("destination_port_gid", common.isNullOrEmpty(line.destination_port_gid)?null:line.destination_port_gid); // Port(海外)-目的港
    map.put("dest_location_gid", common.isNullOrEmpty(line.dest_location_gid)?null:line.dest_location_gid); // Port(海外)-目的港
    map.put("cell_supplier", common.isNullOrEmpty(line.cell_supplier)?null:line.cell_supplier); // 电池供应商
    map.put("supplier", common.isNullOrEmpty(line.supplier)?null:line.supplier);//供应商
    map.put("sizes", common.isNullOrEmpty(line.sizes)?null:line.sizes);//尺寸
    map.put("weight", common.isNullOrEmpty(line.weight)?null:line.weight);//重量
    map.put("lineSyncIdentifier", common.isNullOrEmpty(line.lineSyncIdentifier)?null:line.lineSyncIdentifier); //明细同步标识
    map.put("scp_deleted", common.isNullOrEmpty(line.lineSyncIdentifier)?'U':line.lineSyncIdentifier); //删除标记--Y/U/I
    var lineSyncIdentifier = common.isNullOrEmpty(line.lineSyncIdentifier)?null:line.lineSyncIdentifier;
    if (lineSyncIdentifier != 'D') {
      qty_check = qty_check + (common.isNullOrEmpty(line.qty)?0:parseInt(line.qty));
    }
    //目的地gid取值
    /*var dest_location_gid=""
    if (region=='CHN'){
        if (common.isNullOrEmpty(line.sign) || common.isNullOrEmpty(line.tel) || common.isNullOrEmpty(line.receiving_province)
            || common.isNullOrEmpty(line.receiving_city) || common.isNullOrEmpty(line.destination)){
            throw  "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！"
        }
        dest_location_gid= common.get_dest_location_gid($,line.consignee,line.contact,line.destination,customer,line.receiving_province,line.receiving_city)
        map.put("dest_location_gid", dest_location_gid);
    }else{
        if (line.inco_term=="DDP" || line.inco_term=="DAP" || line.inco_term=="FOB"){
            dest_location_gid= common.get_dest_location_gid($,line.consignee,line.contact,line.destination,customer,line.receiving_province,line.receiving_city)
            map.put("dest_location_gid", dest_location_gid);
        }else{
            //贸易条款不在上面三种的，直接取目的港的值
            map.put("dest_location_gid", line.port);
        }
    }*/
    lines.add(map);
  });
  logmsg("===============明细为"+lines)
  if ("D".equals(sync_identifier)) {
    logmsg("=======取消不校验======")
  }else {
    if (total_qty_check != qty_check) {
      throw '发货通知id为' + shipping_advice_gid.toString().replace("TRINA.","") + '的明细总片数和片数总和不一致'
    }
  }
  return lines;
}

//创建发货计划map
function createDeliveryPlanMap(item) {
  var map = common.hashMap();

  map.put("delivery_plan_gid","TRINA."+item.line_gid);
  map.put("delivery_plan_xid",item.line_gid); //行号添加
  map.put("sales_area",item.sales_area);  //销售区域
  map.put("zone",common.isNullOrEmpty(item.zone)?null:item.zone);  //区域细分
  map.put("source_type",item.source_type);  //来源类型
  map.put("sale_channel",item.distribution_channel);  //销售渠道
  map.put("transport_type",common.isNullOrEmpty(item.transport_mode)?null:item.transport_mode);  //运输方式
  map.put("customer_name",item.customer);  //客户名称
  map.put("pi_number",item.pi_no);  //
  map.put("fob",common.isNullOrEmpty(item.fob_forwarder)?null:item.fob_forwarder);  //FOB货代
  map.put("origin_name",common.isNullOrEmpty(item.origin_location)?null:item.origin_location);  //排产地

  map.put("source_location_gid",item.source_location);  //货源地
  map.put("destination_port",common.isNullOrEmpty(item.destination_port)?null:item.destination_port);  //目的港
  map.put("dest_location_gid",common.isNullOrEmpty(item.destination_location)?null:item.destination_location);  //目的地
  map.put("product_family",item.product_family);  //产品族
  map.put("is_odm",common.isNullOrEmpty(item.is_odm)?null:item.is_odm);  //是否ODM
  map.put("product_range",item.product_range);  //产品系列
  map.put("packing_specification",common.isNullOrEmpty(item.packing_specification)?null:item.packing_specification);  //包装规格
  map.put("power",item.power);  //需求功率
  map.put("plan_shipment_quantity",item.plan_shipment_quantity);  //计划发运数量
  map.put("total_mw",item.total_power);  //总功率(MW)
  map.put("inco_term_gid",common.isNullOrEmpty(item.inco_term)?null:item.inco_term);  //贸易条款
  map.put("customer_inco_term_gid",common.isNullOrEmpty(item.customer_inco_term)?null:item.customer_inco_term);  //客户贸易条款
  map.put("plan_inbound_date",common.isNullOrEmpty(item.plan_inbound_date)?null:item.plan_inbound_date);  //计划完工时间
  map.put("plan_release_date",item.plan_release_date);  //计划放货时间
  map.put("count_sales_month",item.sales_month);  //销售月份-统计销售月份
  map.put("plan_deliver_date",common.isNullOrEmpty(item.plan_deliver_date)?null:item.plan_deliver_date);  //合同交付日期
  map.put("delivery_place",common.isNullOrEmpty(item.delivery_place)?null:item.delivery_place);  //合同要求交货地点
  map.put("remark",common.isNullOrEmpty(item.remark)?null:item.remark);  //备注
  map.put("data_source","interface");  //数据来源
  map.put("delivery_plan_id",item.delivery_plan_id);  //发货计划id添加
  map.put("log_work_group",item.log_work_group);  //物流工作组
  return map;
}
//发货计划字段转大写
function check_delivery_plan_params_to_uppercase(item) {
    //销售渠道
    if (!common.isNullOrEmpty(item.distribution_channel)){
        item.distribution_channel=item.distribution_channel.toUpperCase()
    }
    //运输方式
    if (!common.isNullOrEmpty(item.transport_mode)){
        item.transport_mode=item.transport_mode.toUpperCase()
    }
    //目的港
    if (!common.isNullOrEmpty(item.destination_port)){
        item.destination_port=item.destination_port.toUpperCase()
    }
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}
/*比较发货通知明细列表中的字段是否修改*/
common.check_sal_details=function($,orgi_item,update_item){
    var flag=false
    var attribute_name=common.hashMap(
        "reservoir_area","库区",
        "destination","收货详细地址",
        "destination_port","目的港",
        "gpi_no","GPI",
        "type","产品",
        "inco_term_gid","贸易条款",
        "qty","片数",
        "total_qty","总片数"
    )
    attribute_name.forEach(function (attribute,value) {
         if (orgi_item[attribute] != update_item[attribute]){
              flag=true
         }
    })
    return flag
}

//创建发货通知明细-I-SO-map
function createShippingAdviceSoLinesInsertMap($,lines_data,shipping_advice_gid,region,customer,line_check_list) {
  var lines = common.arrayList();
  var check_map = common.hashMap();
  var ori_line = line_check_list[0];
  logmsg("============ori_line===========" + ori_line);
  var qty_check = 0;
  var total_qty_check = 0;
  lines_data.forEach(function(line){
    var lot_line_id = line.get("lot_line_id");
    var ori_receiving_warehouse = line.get("ori_receiving_warehouse");
    var out_so = line.get("out_so");
    var out_so_line_no = line.get("out_so_line_no");
    var so = line.get("so");
    var so_line_no = line.get("so_line_no");
    var transaction_path = line.get("transaction_path");
    var port = line.get("port");
    var inco_term = line.get("inco_term");
    var customer_inco_term = line.get("customer_inco_term");
    var acid = line.get("acid");
    var fob_forwarder = line.get("fob_forwarder");
    var delivery_required_date = line.get("delivery_required_date");
    var consignee = line.get("consignee");
    var contact = line.get("contact");
    var max_model = line.get("max_model");
    var arrival_quantity = line.get("arrival_quantity");
    var is_mixed = line.get("is_mixed");
    var reservoir_area = line.get("reservoir_area");
    var ac_set = line.get("ac_set");
    var bonded_status = line.get("bonded_status");
    var gpi_no = line.get("gpi_no");
    var lot_no = line.get("lot_no");
    var ctr = line.get("ctr");
    var total_qty = line.get("total_qty");
    var type = line.get("type");
    var power = line.get("power");
    var qty = line.get("qty");
    var actual_source_location = line.get("actual_source_location");
    var busbar = line.get("busbar");
    var color = line.get("color");
    var current_grading = line.get("current_grading");
    var terminal = line.get("terminal");
    var pcs_source = line.get("pcs_source");
    var remark = line.get("remark");
    var inbound_pi = line.get("inbound_pi");
    var receiving_province = line.get("receiving_province");
    var receiving_city = line.get("receiving_city");
    var destination = line.get("destination");
    var qty_per_pallet = line.get("qty_per_pallet");
    var pallets = line.get("pallets");
    var package = line.get("package");
    var free_qty = line.get("free_qty");
    var reservoir_area_code = line.get("reservoir_area_code");
    var warehouse_id = line.get("warehouse_id");
    var warehouse_name = line.get("warehouse_name");
    var single_left_piece = line.get("single_left_piece");
    var unreleased_pallets = line.get("unreleased_pallets");
    var released_pallets = line.get("released_pallets");
    var cell_supplier = line.get("cell_supplier");
    var supplier = line.get("supplier");
    var sizes = line.get("sizes");
    var weight = line.get("weight");

    var lineSyncIdentifier = line.get("lineSyncIdentifier");

    lot_line_id = _isNullOrEmpty(lot_line_id) ? lot_line_id : lot_line_id.toString().replaceAll("\"", "");
    ori_receiving_warehouse = _isNullOrEmpty(ori_receiving_warehouse) ? ori_receiving_warehouse : ori_receiving_warehouse.toString().replaceAll("\"", "");
    out_so = _isNullOrEmpty(out_so) ? out_so : out_so.toString().replaceAll("\"", "");
    out_so_line_no = _isNullOrEmpty(out_so_line_no) ? out_so_line_no : out_so_line_no.toString().replaceAll("\"", "");
    so = _isNullOrEmpty(so) ? so : so.toString().replaceAll("\"", "");
    so_line_no = _isNullOrEmpty(so_line_no) ? so_line_no : so_line_no.toString().replaceAll("\"", "");
    transaction_path = _isNullOrEmpty(transaction_path) ? transaction_path : transaction_path.toString().replaceAll("\"", "");
    port = _isNullOrEmpty(port) ? port : port.toString().replaceAll("\"", "");
    var destination_port_gid = '';
    // 港口校验
    if (!_isNullOrEmpty(port)) {
      var port_check = $.queryService.select("portQuery").eq("location_xid",port).findAll();
      if (port_check.length<=0) {
        throw '港口['+ port +']不存在，请检查书写是否正确';
      }else {
        destination_port_gid = port_check[0].location_gid;
      }
    }
    inco_term = _isNullOrEmpty(inco_term) ? inco_term : inco_term.toString().replaceAll("\"", "");
    customer_inco_term = _isNullOrEmpty(customer_inco_term) ? customer_inco_term : customer_inco_term.toString().replaceAll("\"", "");
    acid = _isNullOrEmpty(acid) ? acid : acid.toString().replaceAll("\"", "");
    fob_forwarder = _isNullOrEmpty(fob_forwarder) ? fob_forwarder : fob_forwarder.toString().replaceAll("\"", "");
    delivery_required_date = _isNullOrEmpty(delivery_required_date) ? delivery_required_date : delivery_required_date.toString().replaceAll("\"", "");
    consignee = _isNullOrEmpty(consignee) ? consignee : consignee.toString().replaceAll("\"", "");
    contact = _isNullOrEmpty(contact) ? contact : contact.toString().replaceAll("\"", "");
    max_model = _isNullOrEmpty(max_model) ? max_model : max_model.toString().replaceAll("\"", "");
    arrival_quantity = _isNullOrEmpty(arrival_quantity) ? arrival_quantity : arrival_quantity.toString().replaceAll("\"", "");
    is_mixed = _isNullOrEmpty(is_mixed) ? is_mixed : is_mixed.toString().replaceAll("\"", "");
    reservoir_area = _isNullOrEmpty(reservoir_area) ? reservoir_area : reservoir_area.toString().replaceAll("\"", "");
    ac_set = _isNullOrEmpty(ac_set) ? ac_set : ac_set.toString().replaceAll("\"", "");
    bonded_status = _isNullOrEmpty(bonded_status) ? bonded_status : bonded_status.toString().replaceAll("\"", "");
    gpi_no = _isNullOrEmpty(gpi_no) ? gpi_no : gpi_no.toString().replaceAll("\"", "");
    lot_no = _isNullOrEmpty(lot_no) ? lot_no : lot_no.toString().replaceAll("\"", "");
    ctr = _isNullOrEmpty(ctr) ? ctr : ctr.toString().replaceAll("\"", "");
    total_qty = _isNullOrEmpty(total_qty) ? total_qty : total_qty.toString().replaceAll("\"", "");
    type = _isNullOrEmpty(type) ? type : type.toString().replaceAll("\"", "");
    power = _isNullOrEmpty(power) ? power : power.toString().replaceAll("\"", "");
    qty = _isNullOrEmpty(qty) ? qty : qty.toString().replaceAll("\"", "");
    actual_source_location = _isNullOrEmpty(actual_source_location) ? actual_source_location : actual_source_location.toString().replaceAll("\"", "");
    busbar = _isNullOrEmpty(busbar) ? busbar : busbar.toString().replaceAll("\"", "");
    color = _isNullOrEmpty(color) ? color : color.toString().replaceAll("\"", "");
    current_grading = _isNullOrEmpty(current_grading) ? current_grading : current_grading.toString().replaceAll("\"", "");
    terminal = _isNullOrEmpty(terminal) ? terminal : terminal.toString().replaceAll("\"", "");
    pcs_source = _isNullOrEmpty(pcs_source) ? pcs_source : pcs_source.toString().replaceAll("\"", "");
    remark = _isNullOrEmpty(remark) ? remark : remark.toString().replaceAll("\"", "");
    inbound_pi = _isNullOrEmpty(inbound_pi) ? inbound_pi : inbound_pi.toString().replaceAll("\"", "");
    receiving_province = _isNullOrEmpty(receiving_province) ? receiving_province : receiving_province.toString().replaceAll("\"", "");
    receiving_city = _isNullOrEmpty(receiving_city) ? receiving_city : receiving_city.toString().replaceAll("\"", "");
    destination = _isNullOrEmpty(destination) ? destination : destination.toString().replaceAll("\"", "");
    qty_per_pallet = _isNullOrEmpty(qty_per_pallet) ? qty_per_pallet : qty_per_pallet.toString().replaceAll("\"", "");
    pallets = _isNullOrEmpty(pallets) ? pallets : pallets.toString().replaceAll("\"", "");
    package = _isNullOrEmpty(package) ? package : package.toString().replaceAll("\"", "");
    free_qty = _isNullOrEmpty(free_qty) ? free_qty : free_qty.toString().replaceAll("\"", "");
    reservoir_area_code = _isNullOrEmpty(reservoir_area_code) ? reservoir_area_code : reservoir_area_code.toString().replaceAll("\"", "");
    warehouse_id = _isNullOrEmpty(warehouse_id) ? warehouse_id : warehouse_id.toString().replaceAll("\"", "");
    warehouse_name = _isNullOrEmpty(warehouse_name) ? warehouse_name : warehouse_name.toString().replaceAll("\"", "");
    single_left_piece = _isNullOrEmpty(single_left_piece) ? single_left_piece : single_left_piece.toString().replaceAll("\"", "");
    unreleased_pallets = _isNullOrEmpty(unreleased_pallets) ? unreleased_pallets : unreleased_pallets.toString().replaceAll("\"", "");
    released_pallets = _isNullOrEmpty(released_pallets) ? released_pallets : released_pallets.toString().replaceAll("\"", "");
    cell_supplier = _isNullOrEmpty(cell_supplier) ? cell_supplier : cell_supplier.toString().replaceAll("\"", "");
    supplier = _isNullOrEmpty(supplier) ? supplier : supplier.toString().replaceAll("\"", "");
    sizes = _isNullOrEmpty(sizes) ? sizes : sizes.toString().replaceAll("\"", "");
    weight = _isNullOrEmpty(weight) ? weight : weight.toString().replaceAll("\"", "");
    lineSyncIdentifier = _isNullOrEmpty(lineSyncIdentifier) ? lineSyncIdentifier : lineSyncIdentifier.toString().replaceAll("\"", "");

    var map = common.hashMap();
    map.put("shipping_advice_line_gid", "TRINA."+lot_line_id);
    map.put("shipping_advice_line_xid", lot_line_id);
    map.put("shipping_advice_gid",shipping_advice_gid);
    map.put("is_orig","0");
    map.put("ori_receiving_warehouse", common.isNullOrEmpty(ori_receiving_warehouse)?null:ori_receiving_warehouse); //原始收货仓库
    map.put("out_so", common.isNullOrEmpty(out_so)?null:out_so);
    map.put("out_so_line_no", common.isNullOrEmpty(out_so_line_no)?null:out_so_line_no);
    map.put("so", common.isNullOrEmpty(so)?null:so);
    map.put("so_line_no", common.isNullOrEmpty(so_line_no)?null:so_line_no);
    map.put("sales_path", common.isNullOrEmpty(transaction_path)?null:transaction_path); //交易路径-销售路径-发货路径
    map.put("destination_port", common.isNullOrEmpty(port)?null:port); // Port(海外)-目的港
    map.put("destination_port_gid", common.isNullOrEmpty(destination_port_gid)?null:destination_port_gid); // Port(海外)-目的港
    // 相互赋值
    if (_isNullOrEmpty(inco_term)) {
      inco_term = customer_inco_term;
    }
    if (_isNullOrEmpty(customer_inco_term)) {
      customer_inco_term = inco_term;
    }
    map.put("inco_term_gid", inco_term);
    map.put("customer_inco_term_gid", customer_inco_term);
    map.put("acid", common.isNullOrEmpty(acid)?null:acid); //埃及海关要求
    map.put("fob", common.isNullOrEmpty(fob_forwarder)?null:fob_forwarder); //FOB代理
    map.put("required_delivery_date", common.isNullOrEmpty(delivery_required_date)?null:delivery_required_date); //要求交货日期
    map.put("sign", common.isNullOrEmpty(consignee)?null:consignee);  //签收人
    map.put("tel", common.isNullOrEmpty(contact)?null:contact); //联系方式
    map.put("max_model", common.isNullOrEmpty(max_model)?null:max_model);
    map.put("arrival_quantity", common.isNullOrEmpty(arrival_quantity)?null:arrival_quantity); //每天到货量
    map.put("is_mixed", common.isNullOrEmpty(is_mixed)?null:is_mixed);
    map.put("reservoir_area", common.isNullOrEmpty(reservoir_area)?null:reservoir_area); //库区
    map.put("reservoir_area_gid", common.isNullOrEmpty(reservoir_area)?null:"TRINA."+reservoir_area); //库区GID
    map.put("ac_set", ac_set);
    // 账套匹配BU
    if (!check_map.bu) {
      var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll();
      if (bu_check_list.size() > 0) {
        var bu_check_map = common.hashMap();
        bu_check_map.put(ac_set,bu_check_list[0].sou1)
        check_map.bu = bu_check_map
      }else {
        throw '根据账套['+ ac_set +']查询不到BU基础数据，请联系业务人员处理;'
      }
    }else {
      if (!check_map.bu.get(ac_set)) {
        var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll();
        if (bu_check_list.size() > 0) {
          check_map.bu.put(ac_set,bu_check_list[0].sou1)
        }else {
          throw '根据账套['+ ac_set +']查询不到BU基础数据，请联系业务人员处理;'
        }
      }
    }
    bu = check_map.bu.get(ac_set);
    map.put("bu", bu);
    map.put("bonded_status", common.isNullOrEmpty(bonded_status)?null:bonded_status);
    map.put("gpi_no", gpi_no);
    map.put("lot_no", common.isNullOrEmpty(lot_no)?null:lot_no);
    map.put("ctr", common.isNullOrEmpty(ctr)?null:ctr);
    map.put("total_qty", common.isNullOrEmpty(total_qty)?null:total_qty);
    total_qty_check = total_qty;
    map.put("type", common.isNullOrEmpty(type)?null:type); //产品族-产品
    map.put("power", common.isNullOrEmpty(power)?0:power);
    map.put("qty", common.isNullOrEmpty(qty)?0:qty);
    if (lineSyncIdentifier != 'D') {
      qty_check = qty_check + (common.isNullOrEmpty(qty)?0:parseInt(qty));
    }
    // qty_check = qty_check + (common.isNullOrEmpty(qty)?0:parseInt(qty));
    map.put("actual_source_location", common.isNullOrEmpty(actual_source_location)?null:actual_source_location); //实际发货区域
    map.put("busbar", common.isNullOrEmpty(busbar)?null:busbar);
    map.put("color", common.isNullOrEmpty(color)?null:color);
    map.put("current_grading", common.isNullOrEmpty(current_grading)?null:current_grading); //电流分档
    map.put("terminal", common.isNullOrEmpty(terminal)?null:terminal); //端子
    map.put("pcs_source", common.isNullOrEmpty(pcs_source)?null:pcs_source); //片源
    map.put("remark", common.isNullOrEmpty(remark)?null:remark);
    map.put("inbound_pi", common.isNullOrEmpty(inbound_pi)?null:inbound_pi);
    map.put("receiving_province", common.isNullOrEmpty(receiving_province)?null:receiving_province);
    map.put("receiving_city", common.isNullOrEmpty(receiving_city)?null:receiving_city);
    map.put("destination", common.isNullOrEmpty(destination)?null:destination);
    map.put("qty_per_pallet", common.isNullOrEmpty(qty_per_pallet)?0:qty_per_pallet);
    map.put("pallets", common.isNullOrEmpty(pallets)?0:pallets);
    map.put("package", common.isNullOrEmpty(package)?null:package);
    map.put("free_qty", common.isNullOrEmpty(free_qty)?null:free_qty);
    logmsg("===============free_qty"+free_qty)
    map.put("reservoir_area_code", reservoir_area_code);
    map.put("warehouse_id", warehouse_id);
    map.put("warehouse_name", warehouse_name);
    map.put("single_left_piece", common.isNullOrEmpty(single_left_piece)?0:single_left_piece);
    map.put("unreleased_pallets",common.isNullOrEmpty(unreleased_pallets)?0:unreleased_pallets);
    map.put("released_pallets",common.isNullOrEmpty(released_pallets)?0:released_pallets);
    map.put("cell_supplier",cell_supplier);
    map.put("supplier", common.isNullOrEmpty(line.supplier)?null:line.supplier);//供应商
    map.put("sizes", common.isNullOrEmpty(line.sizes)?null:line.sizes);//尺寸
    map.put("weight", common.isNullOrEmpty(line.weight)?null:line.weight);//重量
    map.put("lineSyncIdentifier",common.isNullOrEmpty(lineSyncIdentifier)?null:lineSyncIdentifier);
    map.put("scp_deleted",common.isNullOrEmpty(lineSyncIdentifier)?'U':lineSyncIdentifier);
    //目的地gid取值
    var dest_location_gid=""
    if (region=='CHN' || region=="CHINA"){
        if (common.isNullOrEmpty(consignee) || common.isNullOrEmpty(contact) || common.isNullOrEmpty(receiving_province)
            || common.isNullOrEmpty(receiving_city) || common.isNullOrEmpty(destination)){
            throw  "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！，请先通过发货通知同步接口更新原始行数据"
        }
        /*if (!_isNullOrEmpty(receiving_province)) {
          if (receiving_province.length >= 6) {
            throw '收货省份过长'
          }
        }*/
        dest_location_gid= common.get_dest_location_gid($,consignee,contact,destination,customer,receiving_province,receiving_city)
        map.put("dest_location_gid", dest_location_gid);
    }else{
        //if (inco_term=="DDP" || inco_term=="DAP" || inco_term=="FOB"){
        if (inco_term=="DDP" || inco_term=="DAP"){
            /*if (!_isNullOrEmpty(receiving_province)) {
              if (receiving_province.length >= 6) {
                throw '收货省份过长'
              }
            }*/
            dest_location_gid= common.get_dest_location_gid($,consignee,contact,destination,customer,receiving_province,receiving_city)
            map.put("dest_location_gid", dest_location_gid);
        }else{
            //贸易条款不在上面三种的，直接取目的港的值
            map.put("dest_location_gid", destination_port_gid);
        }
    }
    lines.add(map);
  });
  logmsg("===============明细为"+lines)
  if (total_qty_check != qty_check) {
    throw '发货通知id为' + shipping_advice_gid.toString().replace("TRINA.","") + '的明细总片数和片数总和不一致'
  }
  return lines;
}
//发货通知字段转大写
function check_shipping_advice_params_to_uppercase(item) {
    //销售渠道
    if (!common.isNullOrEmpty(item.channel)){
        item.channel=item.channel.toUpperCase()
    }
    if (!common.isNullOrEmpty(item.inco_term_gid)){
        item.inco_term_gid=item.inco_term_gid.toUpperCase()
    }
    if (!common.isNullOrEmpty(item.sales_area)){
        item.sales_area=item.sales_area.toUpperCase()
    }
    if (!common.isNullOrEmpty(item.max_model)){
        item.max_model=item.max_model.toUpperCase()
    }
}
/*检查是否存在重复lot_line_id*/
function check_exist_repeat_lot_line($,line_list,sync) {
    var repeat=false
    var set = new java.util.HashSet()
    var gid_list = common.arrayList();
    line_list.forEach(function (line) {
        set.add(line.shipping_advice_line_xid);
        gid_list.add("TRINA."+line.shipping_advice_line_xid);
    })
    logmsg("====line_list为"+common.toJson(line_list))
    logmsg("====set为"+common.toJson(set))
    if (set.size()!=line_list.size()){
        repeat=true
    }else {
      // 校验是否存在已有数据
      if ("I".equals(sync)) {
        //新增时
        var check = $.queryService.select("shipping_advice_line").in("shipping_advice_line_gid",gid_list).findAll("shipping_advice_line_gid");
        if (check.size() > 0) {
          repeat=true
        }
      }else if ("U".equals(sync)) {
        //更新时
        var check = $.queryService.select("shipping_advice_line").in("shipping_advice_line_gid",gid_list).ne("shipping_advice_gid",line_list[0].shipping_advice_gid).findAll("shipping_advice_line_gid");
        if (check.size() > 0) {
          repeat=true
        }
      }
    }
    return repeat
}

/*检查是否存在重复lot_line_id*/
function check_exist_repeat_lot_line_so($,line_list) {
    var repeat=false
    var set = new java.util.HashSet()
    var gid_list = common.arrayList();
    line_list.forEach(function (line) {
        set.add(line.shipping_advice_line_xid);
        gid_list.add("TRINA."+line.shipping_advice_line_xid);
    })
    if (set.size()!=line_list.size()){
        repeat=true
    }else {
      var check = $.queryService.select("shipping_advice_line").in("shipping_advice_line_gid",gid_list).ne("shipping_advice_gid",line_list[0].shipping_advice_gid).findAll("shipping_advice_line_gid");
      if (check.size() > 0) {
        repeat=true
      }
    }
    return repeat
}

//发货通知节点反馈接口
common.shipping_advice_transport_feedback = function($,datas){
    logmsg("=======shipping_advice_transport_feedback=======" + datas)
    var json_data = common.arrayList();
    datas.forEach(function(data){
        var line_sql = "select sdl.shipping_advice_line_xid AS shipping_advice_line_xid,sdl.lot_no AS lot_no,sum(obl.qty) AS qty from tri_shipping_advice_line sdl left join tri_order_base_line obl on obl.shipping_advice_line_gid = sdl.shipping_advice_line_gid where obl.order_base_gid = 'TRINA."+ data.order_base_xid +"' and obl.shipping_advice_gid = '"+ data.shipping_advice_gid +"' and obl.scp_deleted <> 'Y' group by sdl.shipping_advice_line_xid,sdl.lot_no";
        var lines = $.queryService.jdbcTemplate.queryForList(line_sql);
        logmsg("=========line_sql========" + line_sql);
        logmsg("=========lines========" + lines);
        // var check_bl_event_sql = "select count(1) as countt from tri_bl_event where bl_event_code = '"+ data.bl_event_code +"' and order_base_gid = 'TRINA."+ data.order_base_xid +"'";
        // var check_bl_event = $.queryService.jdbcTemplate.queryForList(check_bl_event_sql);
        // logmsg("=========check_bl_event_sql========" + check_bl_event_sql);
        // logmsg("=========check_bl_event========" + check_bl_event);
        var c_map = common.hashMap(
            // "syncIdentifier",(check_bl_event[0].countt > 1) ? 'U' : 'I',  //同步标识
            "syncIdentifier",'I',  //同步标识
            "basicOrderSn",data.order_base_xid,
            "bl_no",data.bl_no,
            "shipping_advice_id",data.shipping_advice_gid.toString().replace('TRINA.',''),
            "node_status",data.node_status,
            "node_date",_isNullOrEmpty(data.node_date) ? '' : common.getDateStr(data.node_date),
            "servprov", _isNullOrEmpty(data.servprov_gid) ? '' : data.servprov_gid.toString().replace('TRINA.',''),
            "ship_voyage",data.m_vsl_voy,
            "ft",data.destination_port_free_date,
            "plan_pickup_date",_isNullOrEmpty(data.early_pickup_date) ? data.early_pickup_date : common.formatDateTime(common.parseDateTime(data.early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
            "etd",_isNullOrEmpty(data.etd) ? data.etd : common.formatDateTime(common.parseDateTime(data.etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
            "eta",_isNullOrEmpty(data.eta) ? data.eta : common.formatDateTime(common.parseDateTime(data.eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
            "source_port",_isNullOrEmpty(data.port_of_load_location_gid) ? '' : data.port_of_load_location_gid.toString().replace('TRINA.',''),
            "destination_port",_isNullOrEmpty(data.port_of_dis_location_gid) ? '' : data.port_of_dis_location_gid.toString().replace('TRINA.',''),
            "actual_pickup_date",_isNullOrEmpty(data.actual_pickup_date) ? data.actual_pickup_date : common.formatDateTime(common.parseDateTime(data.actual_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
            "actual_shipment_time",_isNullOrEmpty(data.actual_shipment_time) ? data.actual_shipment_time : common.formatDateTime(common.parseDateTime(data.actual_shipment_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
            "actual_sail_time",_isNullOrEmpty(data.actual_sail_time) ? data.actual_sail_time : common.formatDateTime(common.parseDateTime(data.actual_sail_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
            "actual_arrive_port_time",_isNullOrEmpty(data.actual_arrive_port_time) ? data.actual_arrive_port_time : common.formatDateTime(common.parseDateTime(data.actual_arrive_port_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
            "attribute1","",
            "attribute2","",
            "attribute3","",
            "attribute4","",
            "attribute5","",
            "attribute6","",
            "attribute7","",
            "attribute8","",
            "attribute9","",
            "attribute10","",
            "lines",lines //明细信息
        )
        json_data.add(c_map)
    })
    logmsg("=====发货通知反馈接口参数为========" + json_data)
    var json = common.toJson(json_data)
    return json
}

// 构造接口调用数据及调用接口
common.shipping_advice_transport_feedback_send = function($,order_base_list,order_base_gid,bl_event_code,paramname,paramvalue){
  var ob_list = common.arrayList();
  var choice = $.queryService.select("choice").eq("category","bl_event_code").eq("value",bl_event_code).findAll("label");
  var bl_event_code_label = (choice.size()>0) ? choice[0].label : bl_event_code;
  if (_isNullOrEmpty(order_base_list) || order_base_list.length <= 0) {
    var ob_sql = "select obl.shipping_advice_gid,ob.order_base_xid,ob.bl_no,ob.servprov_gid,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid where ob.order_base_gid = '"+ order_base_gid +"' and obl.scp_deleted <> 'Y' group by obl.shipping_advice_gid,ob.order_base_xid,ob.bl_no,ob.servprov_gid,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date";
    logmsg("==========ob_sql==========" + ob_sql);
    ob_list = $.queryService.jdbcTemplate.queryForList(ob_sql);
  }else {
    var ob_gid_str = '';
    for (var i = 0; i < order_base_list.length; i++) {
      if (i == 0) {
        ob_gid_str = order_base_list[i].order_base_gid;
      }else {
        ob_gid_str = ob_gid_str + "','" + order_base_list[i].order_base_gid;
      }
    }
    var ob_sql = "select obl.shipping_advice_gid,ob.order_base_xid,ob.bl_no,ob.servprov_gid,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid where ob.order_base_gid in ('"+ ob_gid_str +"') and obl.scp_deleted <> 'Y' group by obl.shipping_advice_gid,ob.order_base_xid,ob.bl_no,ob.servprov_gid,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date";
    logmsg("==========ob_sql==========" + ob_sql);
    ob_list = $.queryService.jdbcTemplate.queryForList(ob_sql);
  }
  if (ob_list.length > 0) {
    for (var i = 0; i < ob_list.length; i++) {
      ob_list[i].put("bl_event_code",bl_event_code);
      ob_list[i].put("node_status",bl_event_code_label);
      ob_list[i].put("node_date",paramvalue);
    }
    // 调用接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"shipping_advice_transport_feedback",ob_list);
    var resultData=common.shipping_advice_transport_feedback($,ob_list)
    var interface_log_map=common.hashMap()
    logmsg("==========resultData==========" + resultData);
    logmsg("==========result==========" + result);
    if(JSON.parse(result).code==200){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
        // var datas=JSON.parse(result).data
        // datas.forEach(function (data) {
        //     if (data.code==200){
        //         //更新推送wms标识
        //         logmsg("============发货通知反馈接口成功==========")
        //     }
        // })
        if (JSON.parse(result).code==200) {
          logmsg("============发货通知反馈接口成功==========")
        }
    }else{
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).msg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","shipping_advice_transport_feedback");	//接口代码
    interface_log_map.put("interface_name","发货通知反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SCP");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",resultData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
  }
}

function getOblUpdateField() {
  var list = common.arrayList();
  list.add('ori_receiving_warehouse');  //原始收货仓库
  list.add('out_so'); //外部so
  list.add('out_so_line_no'); //外部so行号
  list.add('so'); //内部so
  list.add('so_line_no'); //SO行号
  list.add('sales_path'); //销售路径/交易路径
  list.add('destination_port'); //目的港
  list.add('inco_term_gid');  //贸易条款
  list.add('customer_inco_term_gid'); //客户贸易条款
  list.add('acid'); //埃及海关要求
  list.add('fob');  //FOB代理
  list.add('required_delivery_date'); //要求交货日期
  list.add('sign'); //签收人
  list.add('tel');  //联系方式
  list.add('max_model');  //最大车型
  list.add('arrival_quantity'); //每天到货量
  list.add('is_mixed'); //能否混装
  list.add('reservoir_area'); //库区
  list.add('reservoir_area_gid'); //库区gid
  list.add('terminal_customer');  //最终客户
  list.add('bonded_status');  //保税状态
  list.add('gpi_no'); //GPI No.
  list.add('lot_no'); //Lot No.
  list.add('actual_source_location'); //实际发货区域
  list.add('busbar'); //Busbar
  list.add('color');  //Color
  list.add('current_grading');  //电流分档
  list.add('terminal'); //端子
  list.add('pcs_source'); //片源
  list.add('remark'); //备注
  list.add('inbound_pi'); //入区PI
  // list.add('destination'); //收货详细地址
  list.add('package'); //大小包装
  list.add('ctr'); //CTR
  list.add('type'); //产品-产品族
  list.add('receiving_province'); //收货省份
  list.add('receiving_city'); //收货城市
  list.add('power'); //功率
  list.add('qty'); //qty
  list.add('qty_per_pallet'); //每托片数(单托数量)
  list.add('pallets'); //pallets
  list.add('port_of_dis_location_gid'); //目的港gid--港口--destination_port_gid
  list.add('source_location_gid'); //始发地gid--库区--reservoir_area_gid
  // list.add('total_w'); //Vol(W)---power*unreleased_qty


  list.add('ac_set'); //账套
  list.add('item_type'); //产品-产品类型
  list.add('free_qty'); //free_qty
  list.add('is_free_qty'); //is_free_qty
  return list;
}

function getOrlUpdateField() {
  var list = common.arrayList();
  list.add('');
}

function getSmlUpdateField() {
  var list = common.arrayList();
  list.add('lot_no');
  // list.add('qty');
  // list.add('pallets');
  list.add('packaged_item_gid');
  list.add('packaged_item_xid');
  // list.add('source_location_gid');
  // list.add('dest_location_gid');
  // list.add('free_qty');
  list.add('power');
  list.add('current_grading');
  list.add('so');
  list.add('so_line_no');
  // list.add('customer');
  list.add('gpi_no');
  list.add('customer_pi_number');
  // list.add('early_pickup_date');
  list.add('put_away_zone');
  return list;
}
