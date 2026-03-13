function logmsg(msg) {
    common.getLogger("scpapi.js").info(msg);
}

//发货通知同步接口
httpHandlers.tmScpzShippingAdviceSync = function ($, httpRequest, httpResponse) {
    logmsg("==========tmScpzShippingAdviceSync====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    //bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    //logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    var handlerBsSalesRouteList = common.arrayList();

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();

    var interface_log_map = common.hashMap();
    //定义校验变量
    var check_map = common.hashMap();
    var type_check_map = common.hashMap();
    var oblDestLocationReturnMap = common.hashMap();
    var error=""

    var insert_sp_list=common.arrayList()
    var insert_spl_map=common.hashMap();
    try {
      $.doInNewTransaction(function (status) {
        // 校验接收的数据的条数
        if (scpapiListIsNullOrEmpty(json_list)) {
          throw '未接收到数据'
        }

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
            common.check_scpz_shipping_advice_params($,item,check_map,type_check_map)
          }
          var shipping_advice_refer_id = item.shipping_advice_line_id
          var shipping_advice_lines = item.lines;
          logmsg("====校验之后的item"+common.toJson(item))
          var shipping_advice_map = createShippingAdviceMap($, item);
          logmsg("=========头数据=========" + shipping_advice_map);
          var shipping_advice_line_list = createShippingAdviceLinesMap($,shipping_advice_lines, shipping_advice_refer_id, item.region, item.customer, sync_identifier, item);
          logmsg("=========明细数据=========" + common.toJson(shipping_advice_line_list));
          // 校验是否已存在
          var check_list = $.queryService.select("tm_scp_shipping_advice").eq("shipping_advice_refer_id", shipping_advice_refer_id).findAll();
          logmsg("=========查询数据=========" + common.toJson(check_list));
          if ("I".equals(sync_identifier)) {
            // 校验是否存在
            if (check_list.size() > 0) {
              if (!common.isNullOrEmpty(check_list[0].scp_change_status)) {
                if (check_list[0].scp_change_status.toString().indexOf('DELETE') >= 0) {
                  throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知已被删除，无法新增'
                }else {
                  throw '发货通知id为[' + shipping_advice_refer_id + ']的通知已存在'
                }
              }else {
                throw '发货通知id为[' + shipping_advice_refer_id + ']的通知已存在'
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
                  throw '发货通知id为[' + shipping_advice_refer_id + ']的明细存在lot_line_id重复,请检查'
              }
              shipping_advice_map.qty=shipping_advice_line_list[0].total_qty
              shipping_advice_map.ctr=shipping_advice_line_list[0].ctr
              //$.queryService.insert("shipping_advice", shipping_advice_map);
              var head_destination_port_id = '';
              var head_destination_port = '';
              var head_customer_inco_term = '';
              var head_inco_term = '';
              for (var i = 0; i < shipping_advice_line_list.length; i++) {
                  // 230719 gaoyang 更新头上的目的港、贸易条款信息
                  if (!common.isNullOrEmpty(shipping_advice_line_list[i].port_of_dest_location_name)) {
                    head_destination_port = shipping_advice_line_list[i].port_of_dest_location_name
                    head_destination_port_id = shipping_advice_line_list[i].port_of_dest_location_id
                    shipping_advice_map.put("destination_port_id",head_destination_port_id)
                    shipping_advice_map.put("destination_port",head_destination_port)
                  }
                  if (!common.isNullOrEmpty(shipping_advice_line_list[i].customer_inco_term)) {
                    head_customer_inco_term = shipping_advice_line_list[i].customer_inco_term
                    shipping_advice_map.put("customer_inco_term",head_customer_inco_term)

                  }
                  if (!common.isNullOrEmpty(shipping_advice_line_list[i].inco_term)) {
                    head_inco_term = shipping_advice_line_list[i].inco_term
                    shipping_advice_map.put("inco_term",head_inco_term)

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
                  //$.queryService.insert("tm_scp_shipping_advice_line", shipping_advice_line_list[i]);

                  if (!insert_spl_map.get(shipping_advice_map.shipping_advice_refer_id)) {
                    var insert_spl_list=common.arrayList()
                    insert_spl_list.add(shipping_advice_line_list[i]);
                    insert_spl_map.put(shipping_advice_map.shipping_advice_refer_id,insert_spl_list);
                  }else {
                    insert_spl_map.get(shipping_advice_map.shipping_advice_refer_id).add(shipping_advice_line_list[i]);
                  }
              }
              insert_sp_list.add(shipping_advice_map)
            }
          }else if ("U".equals(sync_identifier)) {
            // 校验是否存在
            if (check_list.size() <= 0) {
                throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知不存在'
            } else if (check_list.size() > 1) {
                throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知多条重复数据'
            } else if (check_list[0].status == 'delete') {
                throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知已作废'
            }else {
              var order_base_gid_list = common.arrayList();
              if (!common.isNullOrEmpty(check_list[0].scp_change_status)) {
                if (check_list[0].scp_change_status.toString().indexOf('DELETE') >= 0) {
                  throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知已被删除，无法更新'
                }
              }
              //执行更新操作
              var bu_ac_set_check_map = common.hashMap();  //账套对应BU
              var acset_check_map = common.hashMap();  //账套基础数据
              var acset_list=$.queryService.select("md_clearing_company_query").findAll("code")//账套基础数据
              if(acset_list.length){
                acset_list.forEach(function (ac) {
                  acset_check_map.put(ac.code,"1")
                })
              }
              var type_check_map = common.hashMap();  //产品类型
              var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
              logmsg("============更新之前的头数据为"+common.toJson(shipping_advice_map))
              var shipping_advice_map1 = common.hashMap();
              shipping_advice_map1.putAll(check_list[0]);
              shipping_advice_map1.putAll(shipping_advice_map);
              logmsg("============更新之前的明细数据为"+common.toJson(shipping_advice_line_list))
              var exist_list=$.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_refer_id",shipping_advice_refer_id).ne("scp_deleted","Y").findAll();
              var exist_list_deleted=$.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_refer_id",shipping_advice_refer_id).eq("scp_deleted","Y").findAll();
              if (exist_list.size() <= 0) {
                throw "根据发货通知行号["+ shipping_advice_refer_id +"]查询不到发货通知行数据，请联系业务人员处理";
              }
              // 230706 gaoyang 改单-重写逻辑-初始化发货通知头改单状态字段值
              var scp_change_status = 'UPDATED_HEAD'  //表头有更新，柜明细无更新

              //校验是否存在重复明细
              var repeat=check_exist_repeat_lot_line($,shipping_advice_line_list,sync_identifier)
              if (repeat){
                  throw '发货通知id为[' + shipping_advice_refer_id + ']的明细存在柜信息行号重复,请检查'
              }
              // 230706 gaoyang 改单-重写逻辑
              // 1、明细按照同步标识进行分组
              var list_i = common.arrayList();
              var list_d = common.arrayList();
              var list_u = common.arrayList();
              var interfaceLineIdList = common.arrayList(); //适配初始无柜信息行的更新
              // var list_empty = common.arrayList();  //无明细同步标识的数据--SCP第二层可能有更新
              for (var i = 0; i < shipping_advice_line_list.length; i++) {
                interfaceLineIdList.add(shipping_advice_line_list[i].shipping_advice_line_no)
                shipping_advice_line_list[i].shipping_advice_id = check_list[0].id
                if (shipping_advice_line_list[i].lineSyncIdentifier == 'I') {
                  scp_change_status = 'UPDATED_HEAD_LINES';
                  list_i.add(shipping_advice_line_list[i]);
                  // 1.1、有明细新增，校验是否已存在
                  for (var j = 0; j < exist_list.length; j++) {
                    if ((shipping_advice_line_list[i].shipping_advice_line_no == exist_list[j].shipping_advice_line_no) && (shipping_advice_line_list[i].shipping_advice_refer_id == exist_list[j].shipping_advice_refer_id)) {
                      throw '柜信息行ID：[' + shipping_advice_line_list[i].shipping_advice_line_no + ']已存在，无法新增'
                    }
                  }
                  for (var j = 0; j < exist_list_deleted.length; j++) {
                    if ((shipping_advice_line_list[i].shipping_advice_line_no == exist_list_deleted[j].shipping_advice_line_no) && (shipping_advice_line_list[i].shipping_advice_refer_id == exist_list_deleted[j].shipping_advice_refer_id)) {
                      throw '柜信息行ID：[' + shipping_advice_line_list[i].shipping_advice_line_no + ']已删除，无法新增'
                    }
                  }
                  // 1.2、插表
                  shipping_advice_line_list[i].shipping_advice_id = check_list[0].id
                  shipping_advice_line_list[i].unreleased_qty = shipping_advice_line_list[i].qty
                  shipping_advice_line_list[i].released_qty = 0
                  shipping_advice_line_list[i].unreleased_pallets = shipping_advice_line_list[i].pallets
                  shipping_advice_line_list[i].released_pallets = 0
                  shipping_advice_line_list[i].is_scp_update = "1"
                  $.queryService.insert("tm_scp_shipping_advice_line", shipping_advice_line_list[i]);
                }else if (shipping_advice_line_list[i].lineSyncIdentifier == 'D') {
                  scp_change_status = 'UPDATED_HEAD_LINES';
                  list_d.add(shipping_advice_line_list[i].shipping_advice_line_no);
                }else if (shipping_advice_line_list[i].lineSyncIdentifier == 'U') {
                  scp_change_status = 'UPDATED_HEAD_LINES';
                  list_u.add(shipping_advice_line_list[i]);
                }else if (common.isNullOrEmpty(shipping_advice_line_list[i].lineSyncIdentifier)) {
                  logmsg("==========无处理==========" + shipping_advice_line_list[i]);
                  //240319 START GAOYANG 未标记的明细不处理，注释U处理代码
                  // // 标记为空，直接视作有更新
                  // scp_change_status = 'UPDATED_HEAD_LINES';
                  // list_u.add(shipping_advice_line_list[i]);
                  //240319 END
                }
              }
              //适配初始无柜信息行的更新-查询是否有原始信息行的数据保留，有且有一条，并且id同发货通知头ID相同，则打上删除标识
              var interfaceOrgLineDataList=$.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_refer_id",shipping_advice_refer_id).notIn("shipping_advice_line_no",interfaceLineIdList).eq("scp_deleted","Y").findAll();
              if (interfaceOrgLineDataList.length == 1 && interfaceOrgLineDataList[0].shipping_advice_line_no == check_list[0].shipping_advice_refer_id) {
                list_d.add(interfaceOrgLineDataList[0].shipping_advice_line_no);
              }
              logmsg("==========list_i==========" + list_i)
              logmsg("==========list_d==========" + list_d)
              logmsg("==========list_u==========" + list_u)
              // 2、分别处理
              if (list_d.length > 0) {
                // 有明细删除，接打上取消标记
                $.queryService.createUpdate("tm_scp_shipping_advice_line").in("shipping_advice_line_no",list_d).set("scp_deleted","Y").set("is_scp_update","1").update();
                //250423 gaoyang 删除标识更新处理调整
                // var obl_gid = $.queryService.select("tm_order_base_line").in("shipping_advice_line_no",list_d).findAll("id","order_base_id");
                // var ob_gid_list=common.arrayList()
                // if (obl_gid.length > 0) {
                //   var obl_gid_list = common.arrayList();
                //   for (var i = 0; i < obl_gid.length; i++) {
                //     obl_gid_list.add(obl_gid[i].id);
                //     ob_gid_list.add(obl_gid[i].order_base_id)
                //   }
                //   order_base_gid_list.addAll(ob_gid_list);
                //   $.queryService.createUpdate("tm_order_base_line").in("id",obl_gid_list).set("scp_deleted","Y").update();
                //   $.queryService.createUpdate("tm_order_release_line").in("order_base_line_id",obl_gid_list).set("scp_deleted","Y").update();
                //   $.queryService.createUpdate("tm_shipment_line").in("order_base_line_id",obl_gid_list).set("scp_deleted","Y").update();
                  $.queryService.createUpdate("tm_order_base_line").in("shipping_advice_line_no",list_d).set("scp_deleted","Y").update();
                  $.queryService.createUpdate("tm_order_release_line").in("shipping_advice_line_no",list_d).set("scp_deleted","Y").update();
                  $.queryService.createUpdate("tm_shipment_line").in("shipping_advice_line_no",list_d).set("scp_deleted","Y").update();


                  // //更新运单明细之后重新调用wms装车计划接口
                  // var shipments=$.queryService.select("tm_shipment").in("order_base_id",ob_gid_list).in("shipment_type","1,3,5,6").eq("is_outgoing","0").findAll()
                  // if (shipments.length){
                  //     try {
                  //         common.tm_resolve_loading_plan_result($, shipments)
                  //     } catch (e) {
                  //         logmsg("======调用装车计划接口报错"+e)
                  //     }
                  // }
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
                    if ((list_u[i].shipping_advice_line_no == exist_list[j].shipping_advice_line_no) && (list_u[i].shipping_advice_refer_id == exist_list[j].shipping_advice_refer_id)) {
                      check_u_exist_flag = true;  //存在则标记为true
                      if (parseInt(list_u[i].qty) == parseInt(exist_list[j].qty)) {
                        // 数量未变更，则同步原始发放数量、发放托盘数
                        list_u[i].unreleased_qty = exist_list[j].unreleased_qty
                        list_u[i].released_qty = exist_list[j].released_qty
                        list_u[i].unreleased_pallets = exist_list[j].unreleased_pallets
                        list_u[i].released_pallets = exist_list[j].released_pallets
                        list_u[i].is_scp_update = "1"
                        list_u_no_qty.add(list_u[i]);
                        list_u_no_qty_gid.add(list_u[i].shipping_advice_line_no);
                        if (list_u_no_qty_str == "") {
                          list_u_no_qty_str = "'" + list_u[i].shipping_advice_line_no + "'";
                        }else {
                          list_u_no_qty_str = list_u_no_qty_str + ",'" + list_u[i].shipping_advice_line_no + "'";
                        }
                      }else {
                        list_u[i].unreleased_qty = list_u[i].qty
                        list_u[i].released_qty = 0
                        list_u[i].unreleased_pallets = list_u[i].pallets
                        list_u[i].released_pallets = 0
                        list_u[i].is_scp_update = "1"
                        list_u_qty.add(list_u[i]);
                        list_u_qty_gid.add(list_u[i].shipping_advice_line_no);
                        if (list_u_qty_str == "") {
                          list_u_qty_str = "'" + list_u[i].shipping_advice_line_no + "'";
                        }else {
                          list_u_qty_str = list_u_qty_str + ",'" + list_u[i].shipping_advice_line_no + "'";
                        }
                      }
                      break;
                    }
                  }
                  for (var j = 0; j < exist_list_deleted.length; j++) {
                    if ((list_u[i].shipping_advice_line_no == exist_list_deleted[j].shipping_advice_line_no) && (list_u[i].shipping_advice_refer_id == exist_list_deleted[j].shipping_advice_refer_id)) {
                      throw '柜信息行ID：[' + list_u[i].shipping_advice_line_no + ']已删除，无法更新'
                    }
                  }
                  if (!check_u_exist_flag) {
                    //匹配不到原明细数据，则报错
                    throw '根据柜信息行ID：[' + list_u[i].shipping_advice_line_no + ']匹配不到原明细数据，无法更新，请调整为新增或删除'
                  }

                }
                logmsg("list_u_qty================" + list_u_qty);
                logmsg("list_u_no_qty================" + list_u_no_qty);
                // b、无数量变更--直接更新并更新后续单据
                if (list_u_no_qty.length > 0) {
                  //240319 START GAOYANG 插入中间表数据，做后续批处理
                  var delete_tm_scp_spl_api_sql1 = "delete from tri_tm_scp_spl_api where shipping_advice_line_no in ("+ list_u_no_qty_str +")";
                  logmsg("========delete_tm_scp_spl_api_sql1=========" + delete_tm_scp_spl_api_sql1);
                  $.queryService.jdbcTemplate.update(delete_tm_scp_spl_api_sql1);
                  $.queryService.batchInsert("tm_scp_spl_api", list_u_no_qty);
                  var delete_shipping_advice_line_sql1 = "delete from tri_tm_scp_shipping_advice_line where shipping_advice_line_no in ("+ list_u_no_qty_str +")";
                  logmsg("========delete_shipping_advice_line_sql1=========" + delete_shipping_advice_line_sql1);
                  $.queryService.jdbcTemplate.update(delete_shipping_advice_line_sql1);
                  //240319 END
                  $.queryService.batchInsert("tm_scp_shipping_advice_line",list_u_no_qty);

                  //250708 交易路径若有更新，检查对应运单是否已确认，未确认则记录id，后续调用交易路径的处理方法
                  var check_sales_route_bs_sql = "select t.id,t.shipment_no,t.complete_status,line.sales_route,splapi.sales_path,line.shipping_advice_line_no from tri_tm_shipment t left join tri_tm_shipment_line line on line.shipment_id = t.id left join tri_tm_scp_spl_api splapi on splapi.shipping_advice_line_no = line.shipping_advice_line_no where splapi.shipping_advice_line_no in ("+ list_u_no_qty_str +") group by t.id,t.shipment_no,t.complete_status, line.sales_route, splapi.sales_path,line.shipping_advice_line_no"
                  logmsg("========check_sales_route_bs_sql=========" + check_sales_route_bs_sql);
                  var check_sales_route_bs_list = $.queryService.jdbcTemplate.queryForList(check_sales_route_bs_sql);
                  var check_sales_route_error_msg = '';
                  if (check_sales_route_bs_list.length > 0) {
                    for (var i = 0; i < check_sales_route_bs_list.length; i++) {
                      if (check_sales_route_bs_list[i].sales_route != check_sales_route_bs_list[i].sales_path) {
                        if (check_sales_route_bs_list[i].complete_status == 'COMPLETED') {
                          check_sales_route_error_msg = check_sales_route_error_msg + '发货通知行号['+ check_sales_route_bs_list[i].shipping_advice_line_no +']对应运单['+ check_sales_route_bs_list[i].shipment_no +']已确认完成，无法更新销售路径字段；'
                        }else if (check_sales_route_bs_list[i].complete_status == 'CLOSED') {
                          check_sales_route_error_msg = check_sales_route_error_msg + '发货通知行号['+ check_sales_route_bs_list[i].shipping_advice_line_no +']对应运单['+ check_sales_route_bs_list[i].shipment_no +']已关闭，无法更新销售路径字段；'
                        }else {
                          handlerBsSalesRouteList.add(check_sales_route_bs_list[i].id);
                        }
                      }
                    }
                  }
                  if (check_sales_route_error_msg != '') {
                    throw check_sales_route_error_msg;
                  }
                  // 同步后续单据--OBL/ORL/SML
                  var obl_update = getOblUpdateField();
                  // var orl_update = getOrlUpdateField();
                  var sml_update = getSmlUpdateField();
                  //存放发货通知明细行号
                  var sal_gids=common.arrayList()
                  var ob_change_map=common.hashMap()
                  for (var i = 0; i < list_u_no_qty.length; i++) {
                    var newSdlLine = list_u_no_qty[i];
                    sal_gids.add(newSdlLine.shipping_advice_line_no)
                    // 处理基础订单及明细
                    var obl_list=$.queryService.select("tm_order_base_line").eq("shipping_advice_line_no",newSdlLine.shipping_advice_line_no).eq("bg_cms","1").findAll("port_of_dest_location_name","order_base_id")
                    logmsg("查到的数量" + obl_list.size());
                    if(obl_list.size()==1){
                       //判断是否变化
                       var orderBaseId=obl_list[0].order_base_id
                       if(obl_list[0].port_of_dest_location_name!=newSdlLine.port_of_dest_location_name){
                         //目的港改变
                         var change_message="目的港由"+obl_list[0].port_of_dest_location_name+"更新为"+newSdlLine.port_of_dest_location_name+";"
                         var changeSet = ob_change_map[orderBaseId];
                         if (!changeSet) {
                           changeSet = new java.util.HashSet();
                           ob_change_map.put(orderBaseId, changeSet); // 用map的put方法存储
                         }
                         changeSet.add(change_message);
                       }
                       
                    }
                    var oblUpdateSrvice = $.queryService.createUpdate("tm_order_base_line").eq("shipping_advice_line_no",newSdlLine.shipping_advice_line_no)
                    oblUpdateSrvice.set("scp_deleted","U")
                    oblUpdateSrvice.set("shipping_advice_line_id",newSdlLine.id)
                    for (var j = 0; j < obl_update.length; j++) {
                      var oblColumn = obl_update[j];
                      var oblValue = newSdlLine.get(oblColumn);
                      if (oblColumn == 'source_location_id') {
                        oblValue = newSdlLine.reservoir_area_id
                        // 库区gid是否存在，存在则记录地点信息，并发放至基础订单
                        if (!common.isNullOrEmpty(oblValue)) {
                          if (common.isNullOrEmpty(location_map[oblValue])) {
                            var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",oblValue).eq("is_active","1").findAll();
                            if (location_check_list.size() > 0) {
                              location_map[oblValue] = location_check_list[0];
                            }
                          }
                          if(!common.isNullOrEmpty(location_map[oblValue])){
                            oblUpdateSrvice.set("source_location_name",location_map[oblValue].name);  //发货地名称
                            oblUpdateSrvice.set("source_location_country",location_map[oblValue].country);  //发货国家
                            oblUpdateSrvice.set("source_location_country_code",location_map[oblValue].country_code);  //发货国家code
                            oblUpdateSrvice.set("source_location_province",location_map[oblValue].province);  //发货省份
                            oblUpdateSrvice.set("source_location_province_code",location_map[oblValue].province_code);  //发货省份code
                            oblUpdateSrvice.set("source_location_city",location_map[oblValue].city);  //发货城市
                            oblUpdateSrvice.set("source_location_city_code",location_map[oblValue].city_code);  //发货城市code
                            oblUpdateSrvice.set("source_destination",location_map[oblValue].description);  //发货详细地址
                            oblUpdateSrvice.set("source_contact_id",location_map[oblValue].contact__id);  //发货联系人ID
                            oblUpdateSrvice.set("source_contact_name",location_map[oblValue].contact__name);  //发货联系人
                            oblUpdateSrvice.set("source_contact_tel",location_map[oblValue].contact__phone);  //发货联系方式
                          }
                        }
                      }else if (oblColumn == 'sales_route') {
                        oblValue = newSdlLine.sales_path;
                      }else if (oblColumn == 'dest_location_id') {
                        // 如果目的地不存在，则匹配
                        if (common.isNullOrEmpty(oblValue)) {
                          var key = newSdlLine.dest_contact_name+'-'+newSdlLine.dest_contact_tel+'-'+newSdlLine.dest_location_detail+'-'+item.customer+'-'+newSdlLine.dest_location_province+'-'+newSdlLine.dest_location_city;
                          if (!oblDestLocationReturnMap[key]) {
                            dest_location_return_map= common.get_dest_location_id($,newSdlLine.dest_contact_name,newSdlLine.dest_contact_tel,newSdlLine.dest_location_detail,item.customer,newSdlLine.dest_location_province,newSdlLine.dest_location_city);
                            oblValue = dest_location_return_map.id;
                            oblDestLocationReturnMap.put(key, dest_location_return_map);
                          }else {
                            oblValue = oblDestLocationReturnMap[key].id;
                          }
                        }
                        if (!common.isNullOrEmpty(oblValue)) {
                          if (common.isNullOrEmpty(location_map[oblValue])) {
                            var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",oblValue).findAll();
                            logmsg("========location_check_list=======" + location_check_list);
                            if (location_check_list.size() > 0) {
                              location_map[oblValue] = location_check_list[0];
                            }
                          }

                          if (!location_map[oblValue]) {
                            oblUpdateSrvice.set("dest_location_name",location_map[oblValue].name);  //目的地名称
                            oblUpdateSrvice.set("dest_location_country",location_map[oblValue].country);  //收货国家
                            oblUpdateSrvice.set("dest_location_country_code",location_map[oblValue].country_code);  //收货国家code
                            oblUpdateSrvice.set("dest_location_province",location_map[oblValue].province);  //收货省份
                            oblUpdateSrvice.set("dest_location_province_code",location_map[oblValue].province_code);  //收货省份code
                            oblUpdateSrvice.set("dest_location_city",location_map[oblValue].city);  //收货城市
                            oblUpdateSrvice.set("dest_location_city_code",location_map[oblValue].city_code);  //收货城市code
                            oblUpdateSrvice.set("dest_location_detail",location_map[oblValue].description);  //收货详细地址
                            oblUpdateSrvice.set("dest_contact_id",location_map[oblValue].contact__id);  //收货联系人ID
                            oblUpdateSrvice.set("dest_contact_name",location_map[oblValue].contact__name);  //收货联系人
                            oblUpdateSrvice.set("dest_contact_tel",location_map[oblValue].contact__phone);  //收货联系方式
                          }
                        }
                      }
                      oblUpdateSrvice.set(oblColumn,oblValue)
                    }
                    oblUpdateSrvice.update();

                    // 250819 gaoyang 不再自动更新后续明细单据的始发地ID
                    // // 更新运单明细-始发地信息
                    // if (!common.isNullOrEmpty(newSdlLine.reservoir_area_id)) {
                    //   //250423 gaoyang 更新逻辑处理调整
                    //   var smlSourUpdateServiceSql = "update tri_tm_shipment_line sml set sml.source_location_id = '"+ newSdlLine.reservoir_area_id +"', sml.source_location_name = '"+ newSdlLine.reservoir_area +"' where sml.shipping_advice_line_no = '"+ newSdlLine.shipping_advice_line_no +"'"
                    //   logmsg("====fahuotongzhi-tongbu===smlSourUpdateServiceSql====" + smlSourUpdateServiceSql);
                    //   $.queryService.jdbcTemplate.update(smlSourUpdateServiceSql)
                    // }
                  }
                  ob_change_map.forEach(function (key,list){
                    var task = $.newTaskContext('scp_change_port_of_dest_location_task')
                    var args=[]
                    args[0]=key
                    args[1]=list
                    $.task(task, args)
                  })
                  //240319 START GAOYANG 批处理上方循环内更新语句
                  // 更新免费片数和总功率
                  var batch_update_free_obl_sql = "update tri_tm_order_base_line a set a.free_qty = (select b.free_qty from tri_tm_scp_spl_api b where a.shipping_advice_line_no = b.shipping_advice_line_no and rownum < 2) where a.is_free_qty = '1' and a.shipping_advice_line_no in ("+ list_u_no_qty_str +") and EXISTS (SELECT 1 FROM tri_tm_scp_spl_api b WHERE b.shipping_advice_line_no = a.shipping_advice_line_no)";
                  logmsg("==========batch_update_free_obl_sql==========" + batch_update_free_obl_sql);
                  $.queryService.jdbcTemplate.update(batch_update_free_obl_sql)
                  // 更新obl/ob总功率
                  var batch_update_totalmw_obl_sql = "update tri_tm_order_base_line set total_w = power*qty where shipping_advice_line_no in ("+ list_u_no_qty_str +")";
                  logmsg("==========batch_update_totalmw_obl_sql==========" + batch_update_totalmw_obl_sql);
                  $.queryService.jdbcTemplate.update(batch_update_totalmw_obl_sql)
                  var batch_update_totalmw_ob_sql = "update tri_tm_order_base ob set ob.free_qty = (select sum(free_qty) from tri_tm_order_base_line where order_base_id = ob.id and scp_deleted <> 'Y'), ob.power = (select sum(total_w) from tri_tm_order_base_line where order_base_id = ob.id and scp_deleted <> 'Y'), ob.total_mw = (select sum(total_w)/1000000 from tri_tm_order_base_line where order_base_id = ob.id and scp_deleted <> 'Y'), ob.qty = (select sum(qty) from tri_tm_order_base_line where order_base_id = ob.id and scp_deleted <> 'Y'), ob.pallets = (select sum(pallets) from tri_tm_order_base_line where order_base_id = ob.id and scp_deleted <> 'Y') where ob.id in (select order_base_id from tri_tm_order_base_line where shipping_advice_line_no in ("+ list_u_no_qty_str +"))";
                  logmsg("==========batch_update_totalmw_ob_sql==========" + batch_update_totalmw_ob_sql);
                  $.queryService.jdbcTemplate.update(batch_update_totalmw_ob_sql)
                  // 处理运输订单及明细

                  //250423 gaoyang 更新逻辑处理调整
                  // var batch_orlUpdateServiceSql = "update tri_tm_order_release_line a set a.scp_deleted = 'U',"+
                  // "a.product_code = (select d.code from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.shipping_advice_line_no = c.shipping_advice_line_no left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id),"+
                  // "a.lot_no = (select b.lot_no from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.shipping_advice_line_no = c.shipping_advice_line_no left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id),"+
                  // "a.power = (select b.power from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.shipping_advice_line_no = c.shipping_advice_line_no left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id),"+
                  // "a.reservoir_area_code = (select b.reservoir_area_code from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.shipping_advice_line_no = c.shipping_advice_line_no left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id)"+
                  // " where a.order_base_line_id in (select obl.id from tri_tm_order_base_line obl where obl.shipping_advice_line_no in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.shipping_advice_line_no = c.shipping_advice_line_no left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id)"
                  var batch_orlUpdateServiceSql = "update tri_tm_order_release_line a set a.scp_deleted = 'U',"+
                  "a.product_code = (select d.code from tri_tm_scp_spl_api b left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  "a.shipping_advice_line_id = (select b.id from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  "a.lot_no = (select b.lot_no from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  "a.so = (select b.so from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  "a.sales_route = (select b.sales_path from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  "a.power = (select b.power from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  "a.reservoir_area_code = (select b.reservoir_area_code from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no)"+
                  " where a.shipping_advice_line_no in ("+ list_u_no_qty_str +")"
                  logmsg("====fahuotongzhi-tongbu===batch_orlUpdateServiceSql====" + batch_orlUpdateServiceSql);
                  $.queryService.jdbcTemplate.update(batch_orlUpdateServiceSql)
                  // 更新免费片数
                  //250423 gaoyang 更新逻辑处理调整
                  // var batch_orlFreeUpdateServiceSql = "update tri_tm_order_release_line a set"+
                  // " a.free_qty = (select b.free_qty from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id)"+
                  // " where a.order_base_line_id in (select obl.id from tri_tm_order_base_line obl where obl.shipping_advice_line_no in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id)"
                  var batch_orlFreeUpdateServiceSql = "update tri_tm_order_release_line a set"+
                  " a.free_qty = (select b.free_qty from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no)"+
                  " where a.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.is_free_qty = '1'"
                  logmsg("====fahuotongzhi-tongbu===batch_orlFreeUpdateServiceSql====" + batch_orlFreeUpdateServiceSql);
                  $.queryService.jdbcTemplate.update(batch_orlFreeUpdateServiceSql)
                  // 处理运单及明细
                  //250423 gaoyang 更新逻辑处理调整
                  // var batch_smlUpdateServiceSql = "update tri_tm_shipment_line a set "+
                  // " a.product_code = (select d.code from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.lot_no = (select b.lot_no from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.power = (select b.power from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.current_grading = (select b.current_grading from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.so = (select b.so from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.so_line_no = (select b.so_line_no from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.gpi = (select b.gpi_no from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.customer_pi = (select b.customer_pi_number from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.reservoir_area_code = (select b.reservoir_area_code from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.id = c.id),"+
                  // " a.scp_deleted = 'U'"+
                  // " where a.order_base_line_id in (select obl.id from tri_tm_order_base_line obl where obl.shipping_advice_line_no in ("+ list_u_no_qty_str +")) and EXISTS (SELECT 1 from tri_tm_scp_spl_api b left join tri_tm_order_base_line c on b.id = c.shipping_advice_line_id left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.order_base_line_id = c.id)"
                  var batch_smlUpdateServiceSql = "update tri_tm_shipment_line a set "+
                  " a.product_code = (select d.code from tri_tm_scp_spl_api b left join tri_md_product d on d.code =upper(b.product_code) where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.shipping_advice_line_id = (select b.id from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.lot_no = (select b.lot_no from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.power = (select b.power from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.current_grading = (select b.current_grading from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.so = (select b.so from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.so_line_no = (select b.so_line_no from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.sales_route = (select b.sales_path from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.gpi = (select b.gpi_no from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.customer_pi = (select b.customer_pi_number from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.reservoir_area_code = (select b.reservoir_area_code from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no),"+
                  " a.scp_deleted = 'U'"+
                  " where a.shipping_advice_line_no in ("+ list_u_no_qty_str +")"
                  logmsg("====fahuotongzhi-tongbu===batch_smlUpdateServiceSql====" + batch_smlUpdateServiceSql);
                  $.queryService.jdbcTemplate.update(batch_smlUpdateServiceSql)
                  // 更新免费片数
                  // var batch_smlFreeUpdateServiceSql = "update tri_tm_shipment_line sml set sml.free_qty = (select b.free_qty from tri_tm_scp_spl_api b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and a.shipping_advice_line_no = b.shipping_advice_line_no) where sml.shipping_advice_line_no in ("+ list_u_no_qty_str +") and sml.is_free_qty = '1'"
                  var batch_smlFreeUpdateServiceSql = "update tri_tm_shipment_line sml set sml.free_qty = (select b.free_qty from tri_tm_order_release_line b where b.shipping_advice_line_no in ("+ list_u_no_qty_str +") and sml.order_release_line_id = b.id) where sml.shipping_advice_line_no in ("+ list_u_no_qty_str +")"
                  logmsg("====fahuotongzhi-tongbu===batch_smlFreeUpdateServiceSql====" + batch_smlFreeUpdateServiceSql);
                  $.queryService.jdbcTemplate.update(batch_smlFreeUpdateServiceSql)
                  //240319 END

                  //使用发货通知明细行号查询对应的基础订单号
                  if (sal_gids.length){
                    //250423 gaoyang 更新逻辑处理调整
                    var tmBsLines = $.queryService.select("tm_shipment_line").in("shipping_advice_line_no",sal_gids).findAll("shipment_id");
                    if (tmBsLines.length) {
                      var bsIdList = common.arrayList();
                      tmBsLines.forEach(function (bsId) {
                          bsIdList.add(bsId.shipment_id)
                      })
                      var shipments= $.queryService.select("tm_shipment").eq("execute_bu","CMBU").in("id",bsIdList).in("shipment_type","1,3,5,6,7").eq("is_outgoing","0").findAll()
                      if (shipments.length){
                          //重新调用装车计划接口
                          common.tm_resolve_loading_plan_result($,shipments)
                      }
                    }
                      // var ob_gids=$.queryService.select("tm_order_base_line").in("shipping_advice_line_no",sal_gids).findAll("id")
                      // if(ob_gids.length){
                      //     var ob_gid_list=common.arrayList()
                      //     ob_gids.forEach(function (ob) {
                      //         ob_gid_list.add(ob.id)
                      //     })
                      //     order_base_gid_list.addAll(ob_gid_list);
                      //     //使用对应的基础订单号查询对应的运单信息
                      //     var shipments= $.queryService.select("tm_shipment").eq("execute_bu","CMBU").in("order_base_id",ob_gid_list).in("shipment_type","1,3,5,6,7").eq("is_outgoing","0").findAll()
                      //     if (shipments.length){
                      //         //重新调用装车计划接口
                      //         common.tm_resolve_loading_plan_result($,shipments)
                      //     }
                      }
                  }
                // c、有数量变更--原单据打上删除标记，柜信息行id更新为取消+原id，并更新后续单据的关联id和打上删除标记；新增插表
                if (list_u_qty.length > 0) {
                  var sal_gids=common.arrayList()
                  var updateListUQtySdlGidStr = ''
                  for (var i = 0; i < list_u_qty.length; i++) {
                    sal_gids.add(list_u_qty[i].shipping_advice_line_no)
                    if (updateListUQtySdlGidStr == '') {
                      updateListUQtySdlGidStr = "'" + list_u_qty[i].shipping_advice_line_no + "'";
                    }else {
                      updateListUQtySdlGidStr = updateListUQtySdlGidStr + ",'" + list_u_qty[i].shipping_advice_line_no + "'";
                    }
                    var shipping_advice_line_no_delete_id=$.businessNumberService.generateByCode("shipping_advice_line_no_delete")
                    var deleteListUQtySql = "update tri_tm_scp_shipping_advice_line set shipping_advice_line_no = '作废"+ shipping_advice_line_no_delete_id + '-' + list_u_qty[i].shipping_advice_line_no +"' where shipping_advice_line_no = '作废"+ list_u_qty[i].shipping_advice_line_no +"'"
                    logmsg("====fahuotongzhi-tongbu===deleteListUQtySql====" + deleteListUQtySql);
                    $.queryService.jdbcTemplate.update(deleteListUQtySql)
                    var deleteListUQtyOblSql = "update tri_tm_order_base_line set shipping_advice_line_no = '作废"+ shipping_advice_line_no_delete_id + '-' + list_u_qty[i].shipping_advice_line_no +"' where shipping_advice_line_no = '作废"+ list_u_qty[i].shipping_advice_line_no +"'"
                    logmsg("====fahuotongzhi-tongbu===deleteListUQtyOblSql====" + deleteListUQtyOblSql);
                    $.queryService.jdbcTemplate.update(deleteListUQtyOblSql)
                    var deleteListUQtyOblSql = "update tri_tm_order_release_line set shipping_advice_line_no = '作废"+ shipping_advice_line_no_delete_id + '-' + list_u_qty[i].shipping_advice_line_no +"' where shipping_advice_line_no = '作废"+ list_u_qty[i].shipping_advice_line_no +"'"
                    logmsg("====fahuotongzhi-tongbu===deleteListUQtyOblSql====" + deleteListUQtyOblSql);
                    $.queryService.jdbcTemplate.update(deleteListUQtyOblSql)
                    var deleteListUQtyOblSql = "update tri_tm_shipment_line set shipping_advice_line_no = '作废"+ shipping_advice_line_no_delete_id + '-' + list_u_qty[i].shipping_advice_line_no +"' where shipping_advice_line_no = '作废"+ list_u_qty[i].shipping_advice_line_no +"'"
                    logmsg("====fahuotongzhi-tongbu===deleteListUQtyOblSql====" + deleteListUQtyOblSql);
                    $.queryService.jdbcTemplate.update(deleteListUQtyOblSql)
                  }
                  var updateListUQtySmlSql = "update tri_tm_shipment_line set scp_deleted = 'Y',shipping_advice_line_no = '作废'||replace(shipping_advice_line_no,'TRINA.') where shipping_advice_line_no in ("+ updateListUQtySdlGidStr +")";
                  var updateListUQtyOrlSql = "update tri_tm_order_release_line set scp_deleted = 'Y',shipping_advice_line_no = '作废'||replace(shipping_advice_line_no,'TRINA.') where shipping_advice_line_no in ("+ updateListUQtySdlGidStr +")";
                  var updateListUQtyOblSql = "update tri_tm_order_base_line set scp_deleted = 'Y',shipping_advice_line_no = '作废'||replace(shipping_advice_line_no,'TRINA.') where shipping_advice_line_no in ("+ updateListUQtySdlGidStr +")";
                  var updateListUQtySql = "update tri_tm_scp_shipping_advice_line set shipping_advice_line_no = '作废'||shipping_advice_line_no,scp_deleted = 'Y' where shipping_advice_line_no in ("+ updateListUQtySdlGidStr +")"
                  logmsg("====fahuotongzhi-tongbu===updateListUQtySmlSql====" + updateListUQtySmlSql);
                  logmsg("====fahuotongzhi-tongbu===updateListUQtyOrlSql====" + updateListUQtyOrlSql);
                  logmsg("====fahuotongzhi-tongbu===updateListUQtyOblSql====" + updateListUQtyOblSql);
                  logmsg("====fahuotongzhi-tongbu===updateListUQtySql====" + updateListUQtySql);
                  $.queryService.jdbcTemplate.update(updateListUQtySmlSql)
                  $.queryService.jdbcTemplate.update(updateListUQtyOrlSql)
                  $.queryService.jdbcTemplate.update(updateListUQtyOblSql)
                  $.queryService.jdbcTemplate.update(updateListUQtySql)

                  for (var i = 0; i < list_u_qty.length; i++) {
                    $.queryService.insert("tm_scp_shipping_advice_line", list_u_qty[i]);
                  }
                  //使用发货通知明细行号查询对应的基础订单号
                  if (sal_gids.length){
                    //250423 gaoyang 更新逻辑处理调整
                    var tmBsLines = $.queryService.select("tm_shipment_line").in("shipping_advice_line_no",sal_gids).findAll("shipment_id");
                    if (tmBsLines.length) {
                      var bsIdList = common.arrayList();
                      tmBsLines.forEach(function (bsId) {
                          bsIdList.add(bsId.shipment_id)
                      })
                      var shipments= $.queryService.select("tm_shipment").eq("execute_bu","CMBU").in("id",bsIdList).in("shipment_type","1,3,5,6,7").eq("is_outgoing","0").findAll()
                      if (shipments.length){
                          //重新调用装车计划接口
                          common.tm_resolve_loading_plan_result($,shipments)
                      }
                    }

                        // var ob_gids=$.queryService.select("tm_order_base_line").in("shipping_advice_line_no",sal_gids).findAll("id")
                        // if(ob_gids.length){
                        //     var ob_gid_list=common.arrayList()
                        //     ob_gids.forEach(function (ob) {
                        //         ob_gid_list.add(ob.id)
                        //     })
                        //     order_base_gid_list.addAll(ob_gid_list);
                        //     //使用对应的基础订单号查询对应的运单信息
                        //     var shipments= $.queryService.select("tm_shipment").eq("execute_bu","CMBU").in("order_base_id",ob_gid_list).in("shipment_type","1,3,5,6,7").eq("is_outgoing","0").findAll()
                        //     if (shipments.length){
                        //         //重新调用装车计划接口
                        //         common.tm_resolve_loading_plan_result($,shipments)
                        //     }
                        // }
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
                  var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,order_base_id from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id in ("+ order_base_gid_str +") group by order_base_id";
                  logmsg("======select_obl_sql======" + select_obl_sql);
                  var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
                  logmsg("======select_obl_list======" + select_obl_list);
                  for (var iii = 0; iii < select_obl_list.length; iii++) {
                    if (select_obl_list[iii].unreleased_sum == 0) {
                      // 全部发放
                      $.queryService.createUpdate("tm_order_base").eq("id",select_obl_list[iii].order_base_id).set("status","released").update();
                    }else if (parseFloat(select_obl_list[iii].qty_sum.toString()) > parseFloat(select_obl_list[iii].unreleased_sum.toString())) {
                      // 部分发放
                      $.queryService.createUpdate("tm_order_base").eq("id",select_obl_list[iii].order_base_id).set("status","partial_released").update();
                    }else {
                      // 取消发放
                      $.queryService.createUpdate("tm_order_base").eq("id",select_obl_list[iii].order_base_id).set("status","release_cancel").update();
                    }
                  }
                }
              }
              //更新发货通知头状态
              if (check_list[0].status != 'new') {
                var select_sd_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum,sum(released_pallets) as released_sum1,sum(unreleased_pallets) as unreleased_sum1,sum(pallets) as pallets_sum from tri_tm_scp_shipping_advice_line where shipping_advice_refer_id = '"+ check_list[0].shipping_advice_refer_id +"' and scp_deleted <> 'Y'";
                logmsg("======select_sd_sql======" + select_sd_sql);
                var select_sd_list = $.queryService.jdbcTemplate.queryForList(select_sd_sql);
                logmsg("======select_sd_list======" + select_sd_list);
                if (scpStrIsNullOrEmpty(select_sd_list[0].released_sum.toString())) {
                  //发放总数为0或为空-取消发放/未发放
                  shipping_advice_map1.status="release_cancel";
                }else if (scpStrIsNullOrEmpty(select_sd_list[0].unreleased_sum.toString())) {
                  //未发放总数为0或为空-全部发放
                  shipping_advice_map1.status="released";
                }else {
                  //发放总数不为0或不为空，且，未发放总数不为0或不为空--部分发放
                  shipping_advice_map1.status="partial_released";
                }
              }

              if(shipping_advice_line_list.length){
                  shipping_advice_map1.total_qty=shipping_advice_line_list[0].total_qty
                  shipping_advice_map1.qty=shipping_advice_line_list[0].total_qty
                  shipping_advice_map1.ctr=shipping_advice_line_list[0].ctr
                  shipping_advice_map1.scp_change_status=scp_change_status
              }
              shipping_advice_map1.put("is_scp_update","1")
              for (var i = 0; i < shipping_advice_line_list.length; i++) {
                  // 230719 gaoyang 更新头上的目的港、贸易条款信息
                  if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].port_of_dest_location_name) && !scpStrIsNullOrEmpty(shipping_advice_line_list[i].port_of_dest_location_id)) {
                      shipping_advice_map1.put("destination_port",shipping_advice_line_list[i].port_of_dest_location_name)
                      shipping_advice_map1.put("destination_port_id",shipping_advice_line_list[i].port_of_dest_location_id)
                  }else {
                    shipping_advice_map1.put("destination_port",null)
                  }
                  if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].customer_inco_term_gid)) {
                      shipping_advice_map1.put("customer_inco_term_gid",shipping_advice_line_list[i].customer_inco_term_gid)

                  }
                  if (!scpStrIsNullOrEmpty(shipping_advice_line_list[i].inco_term_gid)) {
                      shipping_advice_map1.put("inco_term_gid",shipping_advice_line_list[i].inco_term_gid)
                  }
              }
              $.queryService.update("tm_scp_shipping_advice", shipping_advice_map1);


              //250521 gaoyang 国际业务更新后续单据表头信息
              //1、检查本条单据是否为国际业务，是则查询所有未被打上删除标识的发货通知明细
              if (shipping_advice_map1.order_type.indexOf('国内') < 0) {
                var noDeletedLineData = $.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_refer_id",shipping_advice_refer_id).ne("scp_deleted","Y").findAll("id", "shipping_advice_line_no");
                logmsg("==========noDeletedLineData.length==========" + noDeletedLineData.length);
                if (noDeletedLineData.length > 0) {
                  //2、通过明细获取后续所有单据并更新头部信息
                  var noDeletedLineNoDataList = common.arrayList();
                  var noDeletedLineNoDataStr = "";
                  for (var i = 0; i < noDeletedLineData.length; i++) {
                    noDeletedLineNoDataList.add(noDeletedLineData[i].shipping_advice_line_no)

                    if (noDeletedLineNoDataStr == "") {
                      noDeletedLineNoDataStr = "'" + noDeletedLineData[i].shipping_advice_line_no + "'";
                    }else {
                      noDeletedLineNoDataStr = noDeletedLineNoDataStr + ",'" + noDeletedLineData[i].shipping_advice_line_no + "'";
                    }
                  }

                  logmsg("==========noDeletedLineNoDataStr==========" + noDeletedLineNoDataStr);
                  if (noDeletedLineNoDataStr != "") {
                    var batch_update_customer_ob_sql = "update tri_tm_order_base ob set ob.customer = '"+ shipping_advice_map1.customer +"' where ob.id in (select order_base_id from tri_tm_order_base_line where shipping_advice_line_no in ("+ noDeletedLineNoDataStr +"))";
                    logmsg("==========batch_update_customer_ob_sql==========" + batch_update_customer_ob_sql);
                    $.queryService.jdbcTemplate.update(batch_update_customer_ob_sql)
                    var batch_update_customer_or_sql = "update tri_tm_order_release orr set orr.customer_name = '"+ shipping_advice_map1.customer +"' where orr.id in (select order_release_id from tri_tm_order_release_line where shipping_advice_line_no in ("+ noDeletedLineNoDataStr +"))";
                    logmsg("==========batch_update_customer_or_sql==========" + batch_update_customer_or_sql);
                    $.queryService.jdbcTemplate.update(batch_update_customer_or_sql)
                    var batch_update_customer_bs_sql = "update tri_tm_shipment bs set bs.customer_name = '"+ shipping_advice_map1.customer +"' where bs.id in (select shipment_id from tri_tm_shipment_line where shipping_advice_line_no in ("+ noDeletedLineNoDataStr +"))";
                    logmsg("==========batch_update_customer_bs_sql==========" + batch_update_customer_bs_sql);
                    $.queryService.jdbcTemplate.update(batch_update_customer_bs_sql)
                  }
                }
              }
            }
          }else if ("D".equals(sync_identifier)) {
            // 230706 gaoyang 更改接口删除逻辑，非物理删除，检查是否存在后续单据，而更新不同状态
            if (check_list.size() <= 0) {
                throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知不存在'
            } else if (check_list.size() > 1) {
                throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知多条重复数据'
            }else {
              if (!scpStrIsNullOrEmpty(check_list[0].scp_change_status)) {
                if (check_list[0].scp_change_status.toString().indexOf('DELETE') >= 0) {
                  throw '发货通知行id为[' + shipping_advice_refer_id + ']的通知已被删除，无法重复删除'
                }
              }
              // 检查是否存在后续单据-基础订单
              var check_ob_line_sql = "select count(1) as countt from tri_tm_order_base_line where shipping_advice_refer_id = '"+ check_list[0].shipping_advice_refer_id +"'";
              logmsg("====check_ob_line_sql====" + check_ob_line_sql);
              var check_ob_line_list = $.queryService.jdbcTemplate.queryForList(check_ob_line_sql);
              logmsg("====check_ob_line_list====" + check_ob_line_list);
              if (check_ob_line_list[0].countt <= 0) {
                // 无后续单据--SCP取消
                $.queryService.createUpdate("tm_scp_shipping_advice").eq("shipping_advice_refer_id",check_list[0].shipping_advice_refer_id).set("scp_change_status","DELETED_SCP").update();
                // 发货通知明细打上删除标记
                $.queryService.createUpdate("tm_scp_shipping_advice_line").eq("shipping_advice_refer_id",check_list[0].shipping_advice_refer_id).set("scp_deleted","Y").update();
              }else {
                // 有后续单据--取消(待处理)
                $.queryService.createUpdate("tm_scp_shipping_advice").eq("shipping_advice_refer_id",check_list[0].shipping_advice_refer_id).set("scp_change_status","DELETED_PENDING").update();
              }
            }
          }else {
            throw '无法识别的同步标识['+ sync_identifier +']';
          }
        })
      });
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
        logmsg("======新增的发货通知明细为"+common.toJson(insert_spl_map))
        var last_flag=false
        if (insert_spl_map){
          for (var key in insert_spl_map) {
            var set = new java.util.HashSet()
            var insert_spl_list = insert_spl_map.get(key);
            if (insert_spl_list.length) {
              insert_spl_list.forEach(function (spl) {
                  set.add(spl.shipping_advice_line_no)
              })
            }
            if (insert_spl_list.size()!=set.size()){
              //表示有重复lot_line_id需要报错
              last_flag=true
              responseData.setMessage("存在lot_line_id重复的情况,请检查");
              responseData.setCode("400");
              responseData.setMessageType("fail");
            }
          }
        }
        if (insert_sp_list.length && last_flag==false){
            $.queryService.batchInsert("tm_scp_shipping_advice", insert_sp_list);
        }
        for (var k = 0; k < insert_sp_list.length; k++) {
          var insert_spl_list = insert_spl_map.get(insert_sp_list[k].shipping_advice_refer_id)
          for (var kk = 0; kk < insert_spl_list.length; kk++) {
            insert_spl_list[kk].shipping_advice_id = insert_sp_list[k].id;
            insert_spl_list[kk].shipping_advice_refer_id = insert_sp_list[k].shipping_advice_refer_id;
            insert_spl_list[kk].shipping_advice_no = insert_sp_list[k].shipping_advice_no;
          }
          if (insert_spl_list.length && last_flag==false){
              $.queryService.batchInsert("tm_scp_shipping_advice_line", insert_spl_list);
          }
        }

    }
    //插入日志表2
    try {
      // interface_log_map.put("interface_code","tmScpzShippingAdviceSync");	//接口代码
      // interface_log_map.put("interface_name","组件发货通知同步接口");	//接口描述
      // interface_log_map.put("interface_type","HTTP");	//接口类型
      // interface_log_map.put("external_system","SCP");	//外部系统
      // interface_log_map.put("interface_way","接收");	//接口方式
      // interface_log_map.put("request_data",bodyJson);	//请求报文
      // interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
      // $.queryService.insert("interface_log",interface_log_map);
      common.insertInterfaceLogCommon ($,"tm_interface_log","tmScpzShippingAdviceSync","组件发货通知同步接口",bodyJson,responseData,"SCP")
    } catch (e) {
      logmsg("==========tmScpzShippingAdviceSync====日志表插入失败，请稍后重试====" + e)
    }
    logmsg("==========tmScpzShippingAdviceSync====结束====")

    //调用运单的交易路径方法
    if (handlerBsSalesRouteList.length > 0) {
      logmsg("==========执行运单明细的销售路径匹配逻辑========")
      var bsList = $.queryService.select("tm_shipment").in("id", handlerBsSalesRouteList).findAll();
      var task = $.newTaskContext('spl_match_ac_set_task')
      var args=[]
      args[0]=bsList
      $.task(task, args)
    }
    httpResponse.writer.print(common.toJson(responseData));
}

//判断list是否为空
function scpapiListIsNullOrEmpty(list) {
  if (list == null || list.size() <= 0) {
    return true;
  }else {
    return false;
  }
}
//发货通知字段转大写
function check_shipping_advice_params_to_uppercase(item) {
    //销售渠道
    if (!common.isNullOrEmpty(item.channel)){
        item.channel=item.channel.toUpperCase()
    }
    if (!common.isNullOrEmpty(item.customer_inco_term)){
        item.customer_inco_term=item.customer_inco_term.toUpperCase()
    }
    if (!common.isNullOrEmpty(item.inco_term)){
        item.inco_term=item.inco_term.toUpperCase()
    }
    if (!common.isNullOrEmpty(item.sales_area)){
        item.sales_area=item.sales_area.toUpperCase()
    }
    if (!common.isNullOrEmpty(item.max_model)){
        item.max_model=item.max_model.toUpperCase()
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

//校验发货通知接口参数
common.check_scpz_shipping_advice_params=function($,item,check_map,type_check_map){
  logmsg("============type_check_map======" + type_check_map);
  logmsg("============check_map======" + check_map);
  type_check_map = (type_check_map == undefined) ? common.hashMap() : type_check_map;
  logmsg("============type_check_map===2===" + type_check_map);
    if (scpStrIsNullOrEmpty(item.sync_identifier)){
        throw '同步标识为空;'
    }
    if (scpStrIsNullOrEmpty(item.shipping_advice_id)){
        throw '发货通知单号为空;'
    }
    if (scpStrIsNullOrEmpty(item.shipping_advice_line_id)){
        throw '发货通知行号为空;'
    }
    if (scpStrIsNullOrEmpty(item.channel)){
        throw '销售类型为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.channel) {
            // check_map里没有销售类型数据
            check_map.channel = $.queryService.select("choice").eq("category","channel_cmbu").findAll();
        }
        check_list = check_map.channel;
        var check = true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].value == item.channel) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '销售类型填写不正确;'
        }
    }
    if(scpStrIsNullOrEmpty(item.sales_area)){
        throw '发货通知id为'+item.shipping_advice_id+'销售区域为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.sales_area) {
            check_map.sales_area = $.queryService.select("md_cmbu_sale_zone_query").isNull("is_active").findAll("des");
        }
        check_list = check_map.sales_area;
        var check= true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].des == item.sales_area) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '发货通知id为'+item.shipping_advice_id+'销售区域填写不正确;'
        }
    }

    if (scpStrIsNullOrEmpty(item.pi_no)){
        throw 'PI No为空;'
    }
    logmsg("===========item.sales_area====0=====" + item.sales_area);
    logmsg("===========item.area_sub_no====0=====" + item.area_sub_no);
    if (item.sales_area=='CHN' || item.sales_area=='CHINA'){
      if(item.log_work_group=='国内组件-分销' || item.log_work_group=='国内组件-直销' || item.log_work_group=='国内材料杂项调拨组'){
        item.order_type='国内组件'
        item.business_type='销售业务'
      }else{
        item.order_type='国际组件'
        item.business_type='销售业务'
      }
    }else{
      item.order_type='国际组件'
      item.business_type='销售业务'

      if (item.sales_area.indexOf("RMA")>=0){
          item.business_type='RMA业务'
          if (common.isNullOrEmpty(item.area_sub_no)){
            throw '区域细分字段必填'
          }else {
            var area_sub_no1 = item.area_sub_no;
            logmsg("===========item.area_sub_no====1=====" + item.area_sub_no);
            item.area_sub_no = area_sub_no1.toString().replace('[RMA]','')
            logmsg("===========item.area_sub_no====2=====" + item.area_sub_no);
            if (item.area_sub_no == 'CHN' || item.area_sub_no=='CHINA') {
              item.order_type='国内组件'
            }
          }
      }else{
          item.business_type='销售业务'
          item.area_sub_no=null
      }
    }
    //SCP接口默认bu为CMBU
    item.execute_bu = 'CMBU';
    logmsg("============得到的为"+common.toJson(item))
    var shipping_advice_lines = item.lines;
    for (var i = 0; i < shipping_advice_lines.length; i++) {
        var check_gpi_no_flag=true
        var line=shipping_advice_lines[i];
        if (line.lineSyncIdentifier == 'D') {
            continue;
        }
        //获取货物信息
        var type_map = common.hashMap();
        if (!type_check_map.get(line.type)) {
          var zjlj_list= $.queryService.select("md_product").eq("code",line.type).findAll();
          if (zjlj_list.size() > 0){
            type_check_map.put(line.type,zjlj_list[0]);
            type_map = zjlj_list[0];
          }else {
            throw 'TMS无料号['+ line.type +']';
          }
        }else {
          type_map = type_check_map.get(line.type);
        }
        line.product_id = type_map.id;
        line.product_code = type_map.code;
        line.product_name = type_map.name;
        line.product_type = type_map.category1;
        if (common.isNullOrEmpty(type_map.category1) || type_map.category1.indexOf('组件') < 0) {
          if (common.isNullOrEmpty(line.gpi_no)) {
              line.gpi_no=item.pi_no
          }
        }else {
          if (!common.isNullOrEmpty(type_map.category1) && type_map.category1.indexOf('组件') >= 0){
            if(item.order_type=="国内组件"&&common.isNullOrEmpty(line.current_grading)){
                throw '发货通知单号为['+item.shipping_advice_id+']国内组件电流分档不能为空'
            }
            if(scpStrIsNullOrEmpty(line.power)){
              throw '发货通知单号为['+item.shipping_advice_id+']产品货物类型为组件时功率不能为空或为0!'
            }
          }

          //账套校验
          if (scpStrIsNullOrEmpty(line.ac_set)){
              throw '发货通知单号为['+item.shipping_advice_id+']的账套为空;'
          }else{
              var check_list = common.arrayList();
              if (!check_map.ac_set) {
                  check_map.ac_set = $.queryService.select("md_clearing_company").findAll("code");
              }
              check_list = check_map.ac_set;
              var check = true;
              for (var j = 0; j < check_list.length; j++) {
                  if (check_list[j].code == line.ac_set) {
                      check = false;
                      break;
                  }
              }
              if (check) {
                  throw '发货通知单号为['+item.shipping_advice_id+']账套填写不正确;'
              }
          }
        }

        //组件产品-库区数据校验
        //20250508 gaoyang 增加库区code校验
        if (!common.isNullOrEmpty(line.reservoir_area_code) && line.reservoir_area_code != '-1') {
          if (!check_map.reservoir_area_code) {
            var reservoir_area_code_check_map = common.hashMap();
            check_map.reservoir_area_code = reservoir_area_code_check_map;
          }

          logmsg("========reservoir_area_code====2======" + check_map.reservoir_area_code);
          if (!check_map.reservoir_area_code.get(line.reservoir_area_code)) {
           // var reservoir_area_code_check_sql = "select * from tri_md_location loc where loc.type in ('warehouse_area','warehouse_location') and upper(loc.code) = '"+ line.reservoir_area_code.toUpperCase() +"' and upper(loc.warehouse_code) = '"+ line.warehouse_id.toUpperCase() +"'";
            var reservoir_area_code_check_sql = "select * from tri_md_location loc where loc.type in ('warehouse_area','warehouse_location') and upper(loc.code) = '"+ line.reservoir_area_code.toUpperCase() +"'";
            var reservoir_area_code_check_list = $.queryService.jdbcTemplate.queryForList(reservoir_area_code_check_sql);
            if (reservoir_area_code_check_list.size() <= 0) {
              throw '根据发货通知单号为['+item.shipping_advice_id+']的库区代码['+line.reservoir_area_code+']查不到数据，请联系业务人员处理'
            }else {
              check_map.reservoir_area_code.put(line.reservoir_area_code,reservoir_area_code_check_list);
            }
          }

          var check_list = check_map.reservoir_area_code.get(line.reservoir_area_code);
          var check = true;
          for (var j = 0; j < check_list.length; j++) {
            if (check_list[j].code.toUpperCase() == line.reservoir_area_code.toUpperCase()) {
              if (!common.isNullOrEmpty(line.warehouse_id) && line.warehouse_id != '-1') {
                if (common.isNullOrEmpty(check_list[j].warehouse_code)) {
                  continue;
                }
                if (check_list[j].warehouse_code.toUpperCase() != line.warehouse_id.toUpperCase()) {
                  continue;
                }
              }
              line.reservoir_area_id = check_list[j].id;
              line.reservoir_area_code = check_list[j].code;
              line.scp_reservoir_area=check_list[j].name
              line.scp_reservoir_area_id=check_list[j].id
              line.scp_reservoir_area_code=check_list[j].code;
              check = false;
              break;
            }
          }
          if (check) {
            throw '根据发货通知单号为['+item.shipping_advice_id+']的库区代码['+line.reservoir_area_code+']和仓库代码['+ line.warehouse_id +']查不到数据，请联系业务人员处理'
          }
        }else if(line.reservoir_area_code == '-1'){
          line.reservoir_area_id = null
          line.reservoir_area = null
          line.scp_reservoir_area=null
          line.scp_reservoir_area_id=null
          line.scp_reservoir_area_code=line.reservoir_area_code;
        }

        //检查免费片数
        if (i == 0) {
            if (!scpStrIsNullOrEmpty(line.free_qty)) {
                item.free_qty = parseInt(line.free_qty)
            }else {
                item.free_qty = 0;
            }
        }else {
            if (!scpStrIsNullOrEmpty(line.free_qty)) {
                item.free_qty = item.free_qty + parseInt(line.free_qty);
            }
        }

        if (scpStrIsNullOrEmpty(line.shipping_advice_line_id)){
            throw '发货通知单号为['+item.shipping_advice_id+']的发货通知行号为空;'
        }
        // 各明细总片数、CTR是否一致
        if (scpStrIsNullOrEmpty(line.total_qty)){
            throw '发货通知单号为['+item.shipping_advice_id+']的总片数为空;'
        }else{
            if (line.total_qty<=0){
                throw '发货通知单号为['+item.shipping_advice_id+']的总片数小于等于0'
            }else{
                if (line.lot_line_id == item.shipping_advice_line_id && (scpStrIsNullOrEmpty(line.qty) || line.qty==0)) {
                  line.qty=line.total_qty
                }
                if (i > 0) {
                    if (line.total_qty != shipping_advice_lines[0].total_qty) {
                        throw '发货通知单['+item.shipping_advice_id+']的明细上总片数不一致';
                    }
                }
            }
        }
        if (scpStrIsNullOrEmpty(line.ctr)){
            // throw '发货通知单号为['+item.shipping_advice_id+']的ctr为空;'
        }else{
            if (line.ctr<=0){
                throw '发货通知单号为['+item.shipping_advice_id+']的ctr小于等于0'
            }else{
                if (i > 0) {
                    if (line.ctr != shipping_advice_lines[0].ctr) {
                        throw '发货通知单['+item.shipping_advice_id+']的明细上CTR不一致';
                    }
                }
            }
        }

        if (scpStrIsNullOrEmpty(line.qty)){
            throw '发货通知单号为['+item.shipping_advice_id+']的数量为空;'
        }
        if (scpStrIsNullOrEmpty(line.gpi_no)){
            throw '发货通知单号为['+item.shipping_advice_id+']的gpi_no为空;'
        }
        //如果每托片数和托数不为空且大于0，则未发放托数(unreleased_pallets)默认值=托数，已发放托数(released_pallets)默认值=0；否则两个字段默认值都=0
        if (!scpStrIsNullOrEmpty(line.pallets)&&!scpStrIsNullOrEmpty(line.qty_per_pallet)&&line.pallets>0&&line.qty_per_pallet>0){
            line.unreleased_pallets=line.pallets
            line.released_pallets=0
        }else{
            line.unreleased_pallets=0
            line.released_pallets=0
        }

        //计算总功率
        if (i == 0) {
            if (!scpStrIsNullOrEmpty(line.power)) {
                item.power = (line.qty * line.power);
                item.total_mw = (line.qty * line.power)/1000000;
                logmsg("=========1=========" + item.power);
            }else {
                item.power = 0;
                item.total_mw = 0;
                logmsg("=========2=========" + item.power);
            }
        }else {
            if (!scpStrIsNullOrEmpty(line.power)) {
                item.power = item.power + line.qty * line.power;
                item.total_mw = item.total_mw + (line.qty * line.power)/1000000;
                logmsg("=========3=========" + item.power);
            }
        }
        logmsg("==========item.power========" + item.power);
        logmsg("==========item.total_mw========" + item.total_mw);
        logmsg("==========line.qty========" + line.qty);
        logmsg("==========line.power========" + line.power);
        logmsg("==========line.qty * line.power========" + (line.qty * line.power));

        //港口基础数据校验
        if (!common.isNullOrEmptyNew(line.port)) {
          if (!check_map.port) {
            var port_check_map = common.hashMap();
            check_map.port = port_check_map;
          }
          logmsg("==========3========" + check_map.port);
          if (!check_map.port.get(line.port)) {

            var port_check_sql = "select * from tri_md_location loc where loc.type = 'port' and loc.name = '"+ line.port.toString().replaceAll("'","''") +"'";
            var port_check_list = $.queryService.jdbcTemplate.queryForList(port_check_sql);
            if (port_check_list.size() <= 0) {
              port_check_sql = "select * from tri_md_location loc where loc.type = 'port' and upper(loc.name) = '"+ line.port.toUpperCase().replaceAll("'","''") +"'";
              port_check_list = $.queryService.jdbcTemplate.queryForList(port_check_sql);
              if(port_check_list.size() <= 0){
                throw '根据发货通知单号为['+item.shipping_advice_id+']的港口['+ line.port +']，查不到交通港基础数据，请联系业务人员处理;'
              }else {
                check_map.port.put(line.port,port_check_list);
              }
            }else {
              check_map.port.put(line.port,port_check_list);
            }
          }

          var check_list = check_map.port.get(line.port);
          var check = true;
          for (var j = 0; j < check_list.length; j++) {
            if (check_list[j].name.toUpperCase() == line.port.toUpperCase()) {
              line.port_of_dest_location_id = check_list[j].id;
              line.port_of_dest_location_name = check_list[j].name;
              check = false;
              break;
            }
          }
          if (check) {
            throw '根据发货通知单号为['+item.shipping_advice_id+']的港口['+ line.port +']，查不到交通港基础数据，请联系业务人员处理';
          }
        }

        //贸易条款基础数据校验
        if (common.isNullOrEmptyNew(line.inco_term) && common.isNullOrEmptyNew(line.customer_inco_term)) {
            throw '发货通知单号为['+item.shipping_advice_id+']的贸易条款和客户贸易条款不能同时为空;'
        }else {
            // 贸易条款非空时，校验是否准确
            if (!common.isNullOrEmptyNew(line.inco_term)) {
                var check_list = common.arrayList();
                if (!check_map.inco_term) {
                    // check_map里没有贸易条款
                    check_map.inco_term = $.queryService.select("md_inco_term").findAll("code");
                }
                check_list = check_map.inco_term;
                var check= true;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].code == line.inco_term) {
                        check = false;
                        break;
                    }
                }
                if (check) {
                    throw '发货通知单号为['+item.shipping_advice_id+']的贸易条款填写不正确;'
                }
            }
            // 客户贸易条款非空时，校验是否准确
            if (!common.isNullOrEmptyNew(line.customer_inco_term)) {
                var check_list = common.arrayList();
                if (!check_map.inco_term) {
                    // check_map里没有贸易条款
                    check_map.inco_term = $.queryService.select("md_inco_term").findAll("code");
                }
                check_list = check_map.inco_term;
                var check= true;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].code == line.customer_inco_term) {
                        check = false;
                        break;
                    }
                }
                if (check) {
                    throw '发货通知单号为['+item.shipping_advice_id+']的客户贸易条款填写不正确;'
                }
            }
            // 相互赋值
            if (common.isNullOrEmptyNew(line.inco_term)) {
                line.inco_term = line.customer_inco_term;
            }
            if (common.isNullOrEmptyNew(line.customer_inco_term)) {
                line.customer_inco_term = line.inco_term;
            }
        }

        var dest_location_return_map = common.hashMap();
        line.dest_contact_name = line.consignee
        line.dest_contact_tel = line.contact
        line.dest_location_province = line.receiving_province
        line.dest_location_city = line.receiving_city
        line.dest_location_detail = line.destination
        var provinceCityDataMap = common.hashMap();
        if (!common.isNullOrEmpty(line.dest_location_city)) {
          provinceCityDataMap = common.checkCity($,line.dest_location_province,line.dest_location_city);
        }else if (!common.isNullOrEmpty(line.dest_location_province)) {
          provinceCityDataMap = common.checkProvince($,line.dest_location_province);
        }
        // if (item.sales_area=='CHN' || item.sales_area=='CHINA'){
        if (item.order_type=='国内组件'){
            if (common.isNullOrEmpty(line.dest_contact_name) || common.isNullOrEmpty(line.dest_contact_tel) || common.isNullOrEmpty(line.dest_location_province) || common.isNullOrEmpty(line.dest_location_city) || common.isNullOrEmpty(line.dest_location_detail)){
                throw  "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！"
            }
            dest_location_return_map= common.get_dest_location_id_inland($,provinceCityDataMap,line.dest_contact_name,line.dest_contact_tel,line.dest_location_detail,item.customer,line.dest_location_province,line.dest_location_city,item.channel)
        }else{
            if (line.inco_term=="DDP" || line.inco_term=="DAP"){
              if (!common.isNullOrEmpty(line.dest_contact_name) || !common.isNullOrEmpty(line.dest_contact_tel) || !common.isNullOrEmpty(line.dest_location_detail)){
                  dest_location_return_map= common.get_dest_location_id($,line.dest_contact_name,line.dest_contact_tel,line.dest_location_detail,item.customer,line.dest_location_province,line.dest_location_city)
              }else {
                //无数据放空
                dest_location_return_map.put("id",null)
                dest_location_return_map.put("name",null)
              }
            }else{
                //贸易条款不在上面三种的，直接取目的港的值
                dest_location_return_map.put("id",line.port_of_dest_location_id)
                dest_location_return_map.put("name",line.port_of_dest_location_name)
            }
        }
        if(!common.isNullOrEmpty(line.dest_location_detail) && line.dest_location_detail.length()>130){
            throw '发货通知单号为['+item.shipping_advice_id+']的收货详细地址长度最多130个字'
        }
      line.dest_location_id=dest_location_return_map.id
      line.dest_location_name=dest_location_return_map.name
    }
    if(scpStrIsNullOrEmpty(item.log_work_group)){
        throw '发货通知id为'+item.shipping_advice_id+'物流工作组为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.workGroup) {
            //check_map里没有工作组数据
            check_map.workGroup = $.queryService.select("md_org_workinggroupsub_query").eq("bu__code","CMBU").findAll();
        }
        check_list = check_map.workGroup;
        var check= true;
        for (var j = 0; j < check_list.length; j++) {
            if (check_list[j].name == item.log_work_group) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '发货通知id为'+item.shipping_advice_id+'物流工作组['+item.log_work_group+']填写不正确;'
        }
    }
    if (scpStrIsNullOrEmpty(item.plan_release_date) && item.order_type.indexOf("国内")>=0){
        throw '计划放货日期为空;'
    }
}

//获取dest_location_gid(入参包含收货联系人contacts、收货联系电话tel、收货详细地址detail_address,customer客户名称,省份province,城市city,channel销售类型)
common.get_dest_location_id_inland=function($,provinceCityDataMap,contacts,tel,detail_address,customer,province,city,channel){
  var list=$.queryService.select("md_location_with_contact_query")
  var return_map = common.hashMap();
  var update_list=common.arrayList()
  logmsg("=====销售类型为"+channel)
  if (channel=='DISTRIBUTION' || channel=='UTILITY'){
      //表示分销,使用收货人+详细地址匹配运输点
      if (!common.isNullOrEmpty(customer)) {
        list.llike("name",customer)
      }
      list.eq("contact__name",contacts)
      list.eq("description",detail_address)
      list=list.findAll()
      if (list.length==1){
          logmsg("length============1" + list.length)
          //如果匹配出一条数据，则直接返回目的地id和name
          return_map.put("id",list[0].id)
          return_map.put("name",list[0].name)
          //如果IS_ACTIVE字段不为Y则更新为Y
          if(list[0].is_active!='1'){
              list[0].is_active='1'
              update_list.add(list[0])
          }
      }else if(list.length>1){
          logmsg("length===========>1" + list.length)
          //如果匹配出多条数据,使用城市进行匹配
          var count=0
          for (var i = 0; i < list.length; i++) {
              var item=list[i];
              if (item.city==city){
                  count++
                  return_map.put("id",item.id)
                  return_map.put("name",item.name)
                  if(item.is_active!='1'){
                      item.is_active='1'
                      update_list.add(item)
                  }
              }
          }
          if (count>1){
              //使用城市匹配多个运输点,继续使用省份匹配
              count=0
              for (var i = 0; i < list.length; i++) {
                  var item=list[i];
                  if (item.province==province){
                      count++
                      return_map.put("id",item.id)
                      return_map.put("name",item.name)
                      if(item.is_active!='1'){
                          item.is_active='1'
                          update_list.add(item)
                      }
                  }
              }
              if (count>1){
                  //使用签收人依然匹配多个运输点,使用联系电话匹配
                  count=0
                  for (var i = 0; i < list.length; i++) {
                      var item=list[i];
                      if (!common.isNullOrEmpty(tel) && item.contact__phone==tel){
                          count++
                          return_map.put("id",item.id)
                          return_map.put("name",item.name)
                          if(item.is_active!='1'){
                              item.is_active='1'
                              update_list.add(item)
                          }
                      }
                  }
              }else if(count==0){
                  return_map.put("id",list[0].id)
                  return_map.put("name",list[0].name)
                  if(list[0].is_active!='1'){
                      list[0].is_active='1'
                      update_list.add(list[0])
                  }
              }else if(count==0){
                  return_map.put("id",list[0].id)
                  return_map.put("name",list[0].name)
                  if(list[0].is_active!='1'){
                      list[0].is_active='1'
                      update_list.add(list[0])
                  }
              }

          }else if(count==0){
              return_map.put("id",list[0].id)
              return_map.put("name",list[0].name)
              if(list[0].is_active!='1'){
                  list[0].is_active='1'
                  update_list.add(list[0])
              }
          }
      }else{
          logmsg("length============0" + list.length)
          //没有匹配到数据,使用客户名称+收货城市+收货人+序号新增运输点
          var insert_map=common.hashMap()
          var location_name=(common.isNullOrEmpty(customer)?"":customer+"_")+(common.isNullOrEmpty(city)?"":city+"_")+(common.isNullOrEmpty(contacts)?"":contacts)
          if (!common.isNullOrEmpty(location_name)){
              var location_code = $.businessNumberService.generateByCode("location_code");
              var locations=$.queryService.select("md_location").eq("name",location_name).findAll()
              if (locations.length){
                  //已存在此运输点
                  location_name+="-"+location_code
              }
              //构造插入map
              insert_map.put("code",location_code);
              insert_map.put("name",location_name);
              insert_map.put("full_name",location_name);
              insert_map.put("type","transportation");
              insert_map.put("is_active",'1');
              insert_map.put("cmbu",'1');
              insert_map.put("tbu",'1');
              insert_map.put("mmbu",'1');
              insert_map.put("esbu",'1');
              insert_map.put("country_code",provinceCityDataMap.country_code);
              insert_map.put("country",provinceCityDataMap.country);
              insert_map.put("province_code",provinceCityDataMap.province_code);
              insert_map.put("province",provinceCityDataMap.province);
              insert_map.put("city",provinceCityDataMap.city_code);
              insert_map.put("city",provinceCityDataMap.city);
              insert_map.put("description",detail_address);
              $.queryService.insert("md_location",insert_map);
              return_map.put("id",insert_map.id)
              return_map.put("name",insert_map.name)

              var contact_insert_map = common.hashMap();
              var contact_code = $.businessNumberService.generateByCode("contact_code");
              contact_insert_map.put("location_id",insert_map.id);
              contact_insert_map.put("type","location_contact");
              contact_insert_map.put("code",contact_code);
              contact_insert_map.put("name",contacts);
              contact_insert_map.put("phone",tel);
              contact_insert_map.put("is_active",'1');
              contact_insert_map.put("cmbu",'1');
              contact_insert_map.put("tbu",'1');
              contact_insert_map.put("mmbu",'1');
              contact_insert_map.put("esbu",'1');
              $.queryService.insert("md_contact",contact_insert_map);
          }
      }
  }else if(channel=='25-4-29 gaoyang UTILITY调整为：保持和分销一致'){
      //表示直销,使用详细地址匹配运输点,匹配到则返回任一条
      if (!common.isNullOrEmpty(detail_address)){
          list.eq("description",detail_address)
          list=list.findAll()
          if (list.length==1){
              logmsg("length============1" + list.length)
              //如果匹配出一条数据，则直接返回目的地gid
              return_map.put("id",list[0].id)
              return_map.put("name",list[0].name)
              //如果IS_ACTIVE字段不为Y则更新为Y
              if(list[0].is_active!='1'){
                  list[0].is_active='1'
                  update_list.add(list[0])
              }
          }else if(list.length>1){
              //使用详细地址匹配到多个运输点,继续使用城市匹配运输点
              var count=0
              for (var i = 0; i < list.length; i++) {
                  var item=list[i];
                  if (item.city==city){
                      count++
                      return_map.put("id",item.id)
                      return_map.put("name",item.name)
                      if(item.is_active!='1'){
                          item.is_active='1'
                          update_list.add(item)
                      }
                  }
              }
              if (count>1){
                  //使用城市匹配多个运输点,继续使用省份匹配
                  count=0
                  for (var i = 0; i < list.length; i++) {
                      var item=list[i];
                      if (item.province==province){
                          count++
                          return_map.put("id",item.id)
                          return_map.put("name",item.name)
                          if(item.is_active!='1'){
                              item.is_active='1'
                              update_list.add(item)
                          }
                      }
                  }
                  if (count>1){
                      //使用省份依然匹配多个运输点,使用签收人匹配
                      count=0
                      for (var i = 0; i < list.length; i++) {
                          var item=list[i];
                          if (item.contact__name==contacts){
                              count++
                              return_map.put("id",item.id)
                              return_map.put("name",item.name)
                              if(item.is_active!='1'){
                                  item.is_active='1'
                                  update_list.add(item)
                              }
                          }
                      }
                      if (count>1){
                          //使用签收人依然匹配多个运输点,使用联系电话匹配
                          count=0
                          for (var i = 0; i < list.length; i++) {
                              var item=list[i];
                              if (!common.isNullOrEmpty(tel) && item.contact__phone==tel){
                                  count++
                                  return_map.put("id",item.id)
                                  return_map.put("name",item.name)
                                  if(item.is_active!='1'){
                                      item.is_active='1'
                                      update_list.add(item)
                                  }
                              }
                          }
                      }else if(count==0){
                          return_map.put("id",list[0].id)
                          return_map.put("name",list[0].name)
                          if(list[0].is_active!='1'){
                              list[0].is_active='1'
                              update_list.add(list[0])
                          }
                      }
                  }else if(count==0){
                      return_map.put("id",list[0].id)
                      return_map.put("name",list[0].name)
                      if(list[0].is_active!='1'){
                          list[0].is_active='1'
                          update_list.add(list[0])
                      }
                  }

              }else if(count==0){
                  return_map.put("id",list[0].id)
                  return_map.put("name",list[0].name)
                  if(list[0].is_active!='1'){
                      list[0].is_active='1'
                      update_list.add(list[0])
                  }
              }
          }
      }

  }else{
      //其他情况
  }

  //如果IS_ACTIVE字段不为Y则更新为Y
  if(update_list.length>1){
      $.queryService.batchUpdate("md_location", update_list,"IS_ACTIVE")
  }else if (update_list.length == 1) {
      $.queryService.createUpdate("md_location").eq("id",update_list[0].id).set("is_active","1").update();
  }
  return return_map
}
//创建发货通知map
function createShippingAdviceMap($,item) {
  logmsg("===item为"+common.toJson(item))
  var map = common.hashMap();
  map.put("shipping_advice_refer_id",item.shipping_advice_line_id);//发货通知行号
  map.put("shipping_advice_no",item.shipping_advice_id);//发货通知单号
  map.put("release_batch",common.isNullOrEmpty(item.releaseBatch)?null:item.releaseBatch);
  map.put("rr_quarter",common.isNullOrEmpty(item.rr_quarter)?null:item.rr_quarter);
  map.put("channel",item.channel);
  map.put("create_date",common.isNullOrEmpty(item.create_date)?null:item.create_date);  //创建日期
  map.put("region",common.isNullOrEmpty(item.region)?null:item.region);
  map.put("salesman_responsible_area",common.isNullOrEmpty(item.salesman_responsible_area)?null:item.salesman_responsible_area); //销售负责区域
  map.put("customer",common.isNullOrEmpty(item.customer)?null:item.customer.replaceAll("'","‘"));  //客户名称
  map.put("pi_number",item.pi_no);
  map.put("plan_arrange_date",item.plan_release_date); //计划放货日期
  map.put("saler",common.isNullOrEmpty(item.salesperson)?null:item.salesperson);
  map.put("data_source",common.isNullOrEmpty(item.data_source)?"SCP":item.data_source);
  map.put("execute_bu","CMBU");
  map.put("order_type",item.order_type);//订单类型
  map.put("business_type",item.business_type);//业务类型
  map.put("log_work_group",item.log_work_group);//物流工作组
  map.put("sales_area",item.sales_area);//销售区域
  map.put("area_sub_no",common.isNullOrEmpty(item.area_sub_no)?null:item.area_sub_no);//区域细分
  map.put("power",common.isNullOrEmpty(item.power) ? 0 : item.power);//总功率
  map.put("total_mw",common.isNullOrEmpty(item.total_mw) ? 0 : item.total_mw);//总兆瓦
  map.put("free_qty",common.isNullOrEmpty(item.free_qty) ? 0 : item.free_qty);//免费片数
  map.put("terminal_customer",common.isNullOrEmpty(item.terminal_customer)?null:item.terminal_customer); //终端客户
  map.put("remark",common.isNullOrEmpty(item.description)?null:item.description); //备注
  map.put("required_delivery_date", common.isNullOrEmpty(item.lines[0].delivery_required_date)?null:item.lines[0].delivery_required_date); //要求交货日期

  return map;
}

//创建发货通知明细map
function createShippingAdviceLinesMap($,lines_date,shipping_advice_refer_id,region,customer,sync_identifier,item) {
  var lines = common.arrayList();
  var qty_check = 0;
  var total_qty_check = 0;
  lines_date.forEach(function(line){
    var map = common.hashMap();
    if(common.isNullOrEmpty(line.lot_line_id)){
      throw '柜信息行ID不能为空'
    }
    // map.put("id", 1);
    map.put("shipping_advice_line_no", line.lot_line_id);
    map.put("shipping_advice_refer_id",shipping_advice_refer_id);
    map.put("is_orig", line.is_orig);
    map.put("ori_receiving_warehouse", common.isNullOrEmpty(line.ori_receiving_warehouse)?null:line.ori_receiving_warehouse); //原始收货仓库
    map.put("release_batch",common.isNullOrEmpty(item.releaseBatch)?null:item.releaseBatch);
    map.put("out_so", common.isNullOrEmpty(line.out_so)?null:line.out_so);
    map.put("out_so_line_no", common.isNullOrEmpty(line.out_so_line_no)?null:line.out_so_line_no);
    map.put("so", common.isNullOrEmpty(line.so)?null:line.so);
    map.put("so_line_no", common.isNullOrEmpty(line.so_line_no)?null:line.so_line_no);
    map.put("sales_path", common.isNullOrEmpty(line.transaction_path)?null:line.transaction_path); //交易路径-销售路径-发货路径
    map.put("inco_term", line.inco_term);
    map.put("customer_inco_term", line.customer_inco_term);
    map.put("acid", common.isNullOrEmpty(line.acid)?null:line.acid); //埃及海关要求
    map.put("fob", common.isNullOrEmpty(line.fob_forwarder)?null:line.fob_forwarder); //FOB代理
    map.put("required_delivery_date", common.isNullOrEmpty(line.delivery_required_date)?null:line.delivery_required_date); //要求交货日期
    map.put("sign", common.isNullOrEmpty(line.consignee)?null:line.consignee);  //签收人
    map.put("tel", common.isNullOrEmpty(line.contact)?null:line.contact); //联系方式
    map.put("max_model", common.isNullOrEmpty(line.max_model)?null:line.max_model);
    map.put("arrival_quantity", common.isNullOrEmpty(line.arrival_quantity)?null:line.arrival_quantity); //每天到货量
    map.put("is_mixed", common.isNullOrEmpty(line.is_mixed)?null:line.is_mixed);
    map.put("reservoir_area", common.isNullOrEmpty(line.reservoir_area)?null:line.reservoir_area); //库区
    map.put("reservoir_area_code", line.reservoir_area_code); //库区CODE
    map.put("reservoir_area_id", common.isNullOrEmpty(line.reservoir_area_id)?null:line.reservoir_area_id); //库区ID

    map.put("scp_reservoir_area", common.isNullOrEmpty(line.reservoir_area)?null:line.reservoir_area); //库区
    map.put("scp_reservoir_area_code", line.reservoir_area_code); //库区CODE
    map.put("scp_reservoir_area_id", common.isNullOrEmpty(line.reservoir_area_id)?null:line.reservoir_area_id); //库区ID
    map.put("ac_set", common.isNullOrEmpty(line.ac_set) ? null : line.ac_set);
    map.put("bonded_status", common.isNullOrEmpty(line.bonded_status)?null:line.bonded_status);
    map.put("gpi_no", common.isNullOrEmpty(line.gpi_no) ? null : line.gpi_no);
    map.put("lot_no", common.isNullOrEmpty(line.lot_no)?null:line.lot_no);
    map.put("ctr", common.isNullOrEmpty(line.ctr)?null:line.ctr);
    map.put("total_qty", common.isNullOrEmpty(line.total_qty)?null:line.total_qty);
    total_qty_check = line.total_qty;
    map.put("product_id", common.isNullOrEmpty(line.product_id)?null:line.product_id); //产品族-产品
    map.put("product_name", common.isNullOrEmpty(line.product_name)?null:line.product_name); //产品族-产品
    map.put("product_code", common.isNullOrEmpty(line.product_code)?null:line.product_code); //产品族-产品
    map.put("product_type", common.isNullOrEmpty(line.product_type)?null:line.product_type); //产品族-产品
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
    map.put("dest_contact_name", common.isNullOrEmpty(line.dest_contact_name)?null:line.dest_contact_name);
    map.put("dest_contact_tel", common.isNullOrEmpty(line.dest_contact_tel)?null:line.dest_contact_tel);
    map.put("dest_location_province", common.isNullOrEmpty(line.dest_location_province)?null:line.dest_location_province);
    map.put("dest_location_city", common.isNullOrEmpty(line.dest_location_city)?null:line.dest_location_city);
    map.put("dest_location_district", common.isNullOrEmpty(line.dest_location_district)?null:line.dest_location_district);
    map.put("dest_location_detail", common.isNullOrEmpty(line.dest_location_detail)?null:line.dest_location_detail);
    map.put("qty_per_pallet", common.isNullOrEmpty(line.qty_per_pallet)?0:line.qty_per_pallet);
    map.put("pallets", common.isNullOrEmpty(line.pallets)?0:line.pallets);
    map.put("package", common.isNullOrEmpty(line.package)?null:line.package);
    map.put("free_qty", common.isNullOrEmpty(line.free_qty)?null:line.free_qty);
    map.put("warehouse_id", line.warehouse_id);
    map.put("warehouse_refer_code", line.warehouse_refer_code);
    map.put("warehouse_name", line.warehouse_name);
    map.put("bu", "CMBU");
    map.put("single_left_piece", common.isNullOrEmpty(line.single_left_piece)?0:line.single_left_piece);
    map.put("unreleased_pallets",common.isNullOrEmpty(line.unreleased_pallets)?0:line.unreleased_pallets);
    map.put("released_pallets",common.isNullOrEmpty(line.released_pallets)?0:line.released_pallets);
    map.put("port_of_dest_location_name", common.isNullOrEmpty(line.port_of_dest_location_name)?null:line.port_of_dest_location_name); // Port(海外)-目的港
    map.put("port_of_dest_location_id", common.isNullOrEmpty(line.port_of_dest_location_id)?null:line.port_of_dest_location_id); // Port(海外)-目的港
    map.put("dest_location_name", common.isNullOrEmpty(line.dest_location_name)?null:line.dest_location_name); // Port(海外)-目的地
    map.put("dest_location_id", common.isNullOrEmpty(line.dest_location_id)?null:line.dest_location_id); // Port(海外)-目的地id
    map.put("cell_supplier", common.isNullOrEmpty(line.cell_supplier)?null:line.cell_supplier); // 电池供应商
    map.put("supplier_id", common.isNullOrEmpty(line.supplier_id)?null:line.supplier_id);//供应商id
    map.put("supplier_name", common.isNullOrEmpty(line.supplier)?null:line.supplier);//供应商
    map.put("sizes", common.isNullOrEmpty(line.sizes)?null:line.sizes);//尺寸
    map.put("weight", common.isNullOrEmpty(line.weight)?null:line.weight);//重量
    map.put("salesman_responsible_area",common.isNullOrEmpty(item.salesman_responsible_area)?null:item.salesman_responsible_area); //销售负责区域
    map.put("lineSyncIdentifier", common.isNullOrEmpty(line.lineSyncIdentifier)?null:line.lineSyncIdentifier); //明细同步标识
    map.put("scp_deleted", common.isNullOrEmpty(line.lineSyncIdentifier)?'U':line.lineSyncIdentifier); //删除标记--Y/U/I
    var lineSyncIdentifier = common.isNullOrEmpty(line.lineSyncIdentifier)?null:line.lineSyncIdentifier;
    if (lineSyncIdentifier != 'D') {
      qty_check = qty_check + (common.isNullOrEmpty(line.qty)?0:parseInt(line.qty));
    }
    lines.add(map);
  });
  logmsg("===============明细为"+lines)
  if ("D".equals(sync_identifier)) {
    logmsg("=======取消不校验======")
  }else {
    if (total_qty_check != qty_check) {
      throw '发货通知id为[' + shipping_advice_refer_id + ']的明细总片数和片数总和不一致'
    }
  }
  return lines;
}

/*检查是否存在重复lot_line_id*/
function check_exist_repeat_lot_line($,line_list,sync) {
    var repeat=false
    var set = new java.util.HashSet()
    var gid_list = common.arrayList();
    line_list.forEach(function (line) {
        set.add(line.shipping_advice_line_no);
        gid_list.add(line.shipping_advice_line_no);
    })
    logmsg("====line_list为"+common.toJson(line_list))
    logmsg("====set为"+common.toJson(set))
    if (set.size()!=line_list.size()){
        repeat=true
    }else {
      // 校验是否存在已有数据
      if ("I".equals(sync)) {
        //新增时
        var check = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_line_no",gid_list).findAll("shipping_advice_line_no");
        if (check.size() > 0) {
          repeat=true
        }
      }else if ("U".equals(sync)) {
        //更新时
        var check = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_line_no",gid_list).ne("shipping_advice_refer_id",line_list[0].shipping_advice_refer_id).findAll("shipping_advice_line_no");
        if (check.size() > 0) {
          repeat=true
        }
      }
    }
    return repeat
}


function getOblUpdateField() {
  var list = common.arrayList();
  list.add('ori_receiving_warehouse');  //原始收货仓库
  list.add('out_so'); //外部so
  list.add('out_so_line_no'); //外部so行号
  list.add('so'); //内部so
  list.add('so_line_no'); //SO行号
  list.add('sales_route'); //销售路径/交易路径
  list.add('inco_term');  //贸易条款
  list.add('customer_inco_term'); //客户贸易条款
  list.add('acid'); //埃及海关要求
  list.add('fob');  //FOB代理
  list.add('required_delivery_date'); //要求交货日期
  list.add('signatory'); //签收人-spl.dest_contact_name
  list.add('tel');  //联系方式-spl.dest_contact_tel
  list.add('max_model');  //最大车型
  list.add('arrival_quantity'); //每天到货量
  list.add('is_mixed'); //能否混装
  list.add('reservoir_area'); //库区
  list.add('reservoir_area_code'); //库区
  list.add('reservoir_area_id'); //库区id
  // list.add('terminal_customer');  //最终客户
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
  list.add('product_id'); //产品ID
  list.add('product_name'); //产品ID
  list.add('product_code'); //产品ID
  list.add('product_type'); //产品ID
  list.add('dest_location_province'); //收货省份
  list.add('dest_location_city'); //收货城市
  list.add('power'); //功率
  // list.add('qty'); //qty
  list.add('qty_per_pallet'); //每托片数(单托数量)
  list.add('pallets'); //pallets
  list.add('port_of_dest_location_name'); //目的港
  list.add('port_of_dest_location_id'); //目的港gid--港口
  // list.add('source_location_id'); //始发地id--库区--reservoir_area_id
  list.add('source_location_name'); //始发地id--库区--reservoir_area_id
  list.add('dest_location_id'); //目的地
  list.add('dest_location_name'); //目的地
  // list.add('total_w'); //Vol(W)---power*unreleased_qty


  list.add('ac_set'); //账套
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
  list.add('product_id');
  list.add('product_name');
  list.add('product_code');
  list.add('product_type');
  // list.add('source_location_gid');
  // list.add('dest_location_gid');
  // list.add('free_qty');
  list.add('power');
  list.add('current_grading');
  list.add('so');
  list.add('so_line_no');
  // list.add('customer');
  list.add('gpi_no');
  list.add('customer_pi');
  // list.add('early_pickup_date');
  list.add('put_away_zone');
  return list;
}
// 构造接口调用数据及调用接口
common.tm_shipping_advice_transport_feedback_send = function($,order_base_list,order_base_id,ship_event_code,paramname,paramvalue){
  var ob_list = common.arrayList();
  var choice = $.queryService.select("choice").eq("category","ship_event_code").eq("value",ship_event_code).findAll("label");
  var bl_event_code_label = (choice.size()>0) ? choice[0].label : ship_event_code;
  if (common.isNullOrEmpty(order_base_list) || order_base_list.length <= 0) {
    var ob_sql = "select obl.shipping_advice_refer_id,ob.id,ob.bl_no,ob.carrier,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id where ob.id = '"+ order_base_id +"' and obl.scp_deleted <> 'Y' group by obl.shipping_advice_refer_id,ob.id,ob.bl_no,ob.carrier,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date";
    logmsg("==========ob_sql==========" + ob_sql);
    ob_list = $.queryService.jdbcTemplate.queryForList(ob_sql);
  }else {
    var ob_gid_str = '';
    for (var i = 0; i < order_base_list.length; i++) {
      if (i == 0) {
        ob_gid_str = order_base_list[i].id;
      }else {
        ob_gid_str = ob_gid_str + "','" + order_base_list[i].id;
      }
    }
    var ob_sql = "select obl.shipping_advice_refer_id,ob.id,ob.bl_no,ob.carrier,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id where ob.id in ('"+ ob_gid_str +"') and obl.scp_deleted <> 'Y' group by obl.shipping_advice_refer_id,ob.id,ob.bl_no,ob.carrier,ob.m_vsl_voy,ob.early_pickup_date,ob.etd,ob.eta,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.actual_shipment_time,ob.actual_sail_time,ob.actual_arrive_port_time,ob.destination_port_free_date";
    logmsg("==========ob_sql==========" + ob_sql);
    ob_list = $.queryService.jdbcTemplate.queryForList(ob_sql);
  }
  if (ob_list.length > 0) {
    for (var i = 0; i < ob_list.length; i++) {
      ob_list[i].put("bl_event_code",ship_event_code);
      ob_list[i].put("node_status",bl_event_code_label);
      ob_list[i].put("node_date",paramvalue);
    }
    // 调用接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"shipping_advice_transport_feedback",ob_list);
    var resultData=common.tm_shipping_advice_transport_feedback($,ob_list)
    var interface_log_map=common.hashMap()
    logmsg("==========resultData==========" + resultData);
    logmsg("==========result==========" + result);
    if(JSON.parse(result).code==200){
      //调用成功
      interface_log_map.put("interface_status","10");	//接口状态-正常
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
    $.queryService.insert("tm_interface_log",interface_log_map);
  }
}
//发货通知节点反馈接口
common.tm_shipping_advice_transport_feedback = function($,datas){
  logmsg("=======shipping_advice_transport_feedback=======" + datas)
  var json_data = common.arrayList();
  datas.forEach(function(data){
    var line_sql = "select sdl.shipping_advice_refer_id AS shipping_advice_line_no,sdl.lot_no AS lot_no,sum(obl.qty) AS qty from tri_tm_scp_shipping_advice_line sdl left join tri_tm_order_base_line obl on obl.shipping_advice_line_id = sdl.id where obl.order_base_id = '"+ data.id +"' and obl.shipping_advice_refer_id = '"+ data.shipping_advice_refer_id +"' and obl.scp_deleted <> 'Y' group by sdl.shipping_advice_refer_id,sdl.lot_no";
    var lines = $.queryService.jdbcTemplate.queryForList(line_sql);
    logmsg("=========line_sql========" + line_sql);
    logmsg("=========lines========" + lines);
    var c_map = common.hashMap(
        "syncIdentifier",'I',  //同步标识
        "basicOrderSn",$.queryService.select("tm_order_base").eq("id",data.id).findAll()[0].order_base_no,
        "bl_no",data.bl_no,
        "shipping_advice_id",data.shipping_advice_refer_id,
        "node_status",data.node_status,
        "node_date",common.isNullOrEmpty(data.node_date) ? '' : common.getDateStr(data.node_date),
        "servprov", common.isNullOrEmpty(data.carrier) ? '' : data.carrier,
        "ship_voyage",data.m_vsl_voy,
        "ft",data.destination_port_free_date,
        "plan_pickup_date",common.isNullOrEmpty(data.early_pickup_date) ? data.early_pickup_date : common.formatDateTime(common.parseDateTime(data.early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
        "etd",common.isNullOrEmpty(data.etd) ? data.etd : common.formatDateTime(common.parseDateTime(data.etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
        "eta",common.isNullOrEmpty(data.eta) ? data.eta : common.formatDateTime(common.parseDateTime(data.eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
        "source_port",common.isNullOrEmpty(data.port_of_source_location_name) ? '' : data.port_of_source_location_name,
        "destination_port",common.isNullOrEmpty(data.port_of_dest_location_name) ? '' : data.port_of_dest_location_name,
        "actual_pickup_date",common.isNullOrEmpty(data.actual_pickup_date) ? data.actual_pickup_date : common.formatDateTime(common.parseDateTime(data.actual_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
        "actual_shipment_time",common.isNullOrEmpty(data.actual_shipment_time) ? data.actual_shipment_time : common.formatDateTime(common.parseDateTime(data.actual_shipment_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
        "actual_sail_time",common.isNullOrEmpty(data.actual_sail_time) ? data.actual_sail_time : common.formatDateTime(common.parseDateTime(data.actual_sail_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
        "actual_arrive_port_time",common.isNullOrEmpty(data.actual_arrive_port_time) ? data.actual_arrive_port_time : common.formatDateTime(common.parseDateTime(data.actual_arrive_port_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd HH:mm:ss'),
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
  var json = common.toJson(json_data)
  logmsg("=====发货通知反馈接口参数为========" + json)
  return json
}
