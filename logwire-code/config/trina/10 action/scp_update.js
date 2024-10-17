function logmsg(msg){
    common.getLogger("********scp_update.js********").info(msg)
}
//打开选择运单号panel
actions.add_to_shipment_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_base_gid_list=common.arrayList()
    var set = new java.util.HashSet();
    rows.forEach(function (row) {
        if (row.scp_deleted=='Y'){
            throw  '基础订单行号为'+row.order_base_line_xid+"的明细已有删除标识,不能添加至运单"
        }
        order_base_gid_list.add(row.order_base_gid)
        set.add(row.order_base_gid)
    })
    if (set.size()>1){
        throw '只能勾选一条基础订单的明细'
    }
    var datas=$.queryService.select("shipment_query").in("order_base_gid",order_base_gid_list).findAll("shipment_xid")

    response.setCode('dataset')
    response.appendCode('raw_event')
    if (datas.length<=0){
        throw '根据勾选的订单没有查询到对应的运单,请检查'
    }
    response.appendData({
        'name': 'shipment_xid_data',
        'value': null
    })
    response.appendData(common.arrayList({
        'rawEventName': 'shipment_xid_data.showDialog',
        'rawEventData': 'data'
    }))
}

//选择运单之后添加至运单明细和订单明细
actions.add_to_shipment_line = function($,namespace, request, response) {
    logmsg("=======添加至运单开始")
    var aux=request.body.aux
    var shipment_xid=aux.shipment_xid
    var rows=aux.rows
    var shipment_line_list=common.arrayList()
    var orl_list=common.arrayList()
    var shipment=$.queryService.select("shipment_query").eq("shipment_gid","TRINA."+shipment_xid).find()
    logmsg("=======添加至运单的运单信息为"+common.toJson(shipment))
    var ob_gid_set = new java.util.HashSet()
    var index_i=0
    var selectAll=aux.selectAll
    var headrows=aux.headrows
    if (selectAll){
        //全选,则把未勾选的明细也添加上
        var ob_gid_list=common.arrayList()
        headrows.forEach(function (head) {
            ob_gid_list.add(head.order_base_gid)
        })
        var obl_gid_list=common.arrayList()
        rows.forEach(function (row) {
            obl_gid_list.add(row.order_base_line_gid)
        })
        var other_obl_list=$.queryService.select("order_base_line_query").in("order_base_gid",ob_gid_list).notIn("order_base_line_gid",obl_gid_list).findAll()
        rows.addAll(other_obl_list)
    }
    logmsg("====rows的长度为"+rows.length)
    //根据勾选的基础订单明细生成对应的运单明细
    var count=0
    var shipment_total_power=0
    var shipment_unreleased_qty=0
    rows.forEach(function (row) {
        //更新基础订单发放状态时用
        ob_gid_set.add(row.order_base_gid)
        var ob=$.queryService.select("order_base_query").eq("order_base_gid",row.order_base_gid).find()
        logmsg("=======添加至运单的运单勾选明细信息为"+common.toJson(row))
        if (row.unreleased_qty<=0 ){
            throw  '基础订单行号为'+row.order_base_line_xid+'的发放数量必须大于0'
        }
        if (row.unreleased_qty>row.qty){
            throw  '基础订单行号为'+row.order_base_line_xid+'的发放数量不能大于Qty'
        }
        var total_released_qty = parseInt(row.unreleased_qty.toString()) + (common.isNullOrEmpty(row.released_qty) ? 0 : row.released_qty);
        if (total_released_qty > row.qty) {
            throw '基础订单明细：[' + row.order_base_line_xid + ']，填写的发放数量不能大于未发放数量';
        }
        if (row.inco_term_gid!=shipment.inco_term_gid){
            throw  '基础订单行号为'+row.order_base_line_xid+'的贸易条款['+row.inco_term_gid+']和要添加运单的贸易条款['+shipment.inco_term_gid+']不一致,请检查'
        }
        if (row.ac_set!=shipment.attribute3){
            throw  '基础订单行号为'+row.order_base_line_xid+'账套['+row.ac_set+']和要添加运单的结算公司['+shipment.attribute3+']不一致,请检查'
        }
        //如果功率大于0,更新运输订单和运单上的总功率
        var total_power=0
        if (row.power>0){
            total_power=row.power * row.unreleased_qty
        }
        shipment_total_power+=total_power
        shipment_unreleased_qty+=row.unreleased_qty
        logmsg("====明细总功率为"+total_power)
        //运输订单信息
        var orrs=$.queryService.select("order_release").eq("ob_gid",row.order_base_gid).findAll("attribute_number2","total_item_package_count","attribute6","attribute2","early_pickup_date")
        if (orrs.length){
            $.queryService.createUpdate("order_release").eq("ob_gid",row.order_base_gid).set("attribute_number2",orrs[0].attribute_number2+total_power).set("total_item_package_count",orrs[0].total_item_package_count+row.unreleased_qty).update()
        }
        //$.queryService.createUpdate("shipment").eq("shipment_gid",shipment.shipment_gid).set("attribute_number7",shipment.attribute_number7+total_power).set("total_item_package_count",shipment.total_item_package_count+row.unreleased_qty).update()
        //每托片数大于0时,计算总托盘数
        if (row.qty_per_pallet>0){
            //每托片数大于0
            var multiple = Math.ceil(parseInt(row.unreleased_qty.toString())/parseInt(row.qty_per_pallet.toString())) //倍数-向上取整
            if (multiple >= row.unreleased_pallets) {
                //如果计算的托盘数大于等于未发放托盘数,那么使用未发放托盘数
                row.packaging_unit_count = row.unreleased_pallets
            }else {
                row.packaging_unit_count=multiple
            }
        }
        //发放数量计算
        var qty_item=$.queryService.select("order_base_line").eq("order_base_line_gid",row.order_base_line_gid).find()
        //package_item计算
        var packaged_item_gid_sql = "select packaged_item_gid from packaged_item where packaged_item_xid =upper('"+ row.type +"')";
        var list = $.jdbcTemplate.queryForList(packaged_item_gid_sql);
        var packaged_item_gid = '';
        if (list.size() > 0) {
            packaged_item_gid = list[0].packaged_item_gid;
        }
        var insert_map=common.hashMap()
        insert_map.put("shipment_gid","TRINA."+shipment_xid)
        insert_map.put("order_base_line_gid",row.order_base_line_gid)
        insert_map.put("lot_no",row.lot_no)
        insert_map.put("qty",row.unreleased_qty)
        insert_map.put("pallets",row.unreleased_pallets)
        insert_map.put("packaged_item_gid",packaged_item_gid)
        insert_map.put("packaged_item_xid",common.isNullOrEmpty(packaged_item_gid)?null:packaged_item_gid.replace("TRINA.",""))
        if (shipment.attribute_number4=='3'){
            insert_map.put("source_location_gid",ob.port_of_load_location_gid)
            insert_map.put("dest_location_gid",ob.port_of_dis_location_gid)
        }else if(shipment.attribute_number4=='4'){
            insert_map.put("source_location_gid",ob.port_of_dis_location_gid)
            insert_map.put("dest_location_gid",row.dest_location_gid)
        }else if(shipment.attribute_number4=='2'){
            insert_map.put("source_location_gid",row.source_location_gid)
            insert_map.put("dest_location_gid",ob.port_of_load_location_gid)
        }else{
            insert_map.put("source_location_gid",row.source_location_gid)
            insert_map.put("dest_location_gid",row.dest_location_gid)
        }
        insert_map.put("package",row.package)
        insert_map.put("domain_name","TRINA")
        insert_map.put("insert_date",$.now())
        insert_map.put("insert_user",$.userName)
        insert_map.put("free_qty",row.free_qty)
        insert_map.put("power",row.power)
        insert_map.put("current_grading",row.current_grading)
        insert_map.put("so",row.so)
        insert_map.put("so_line_no",row.so_line_no)
        insert_map.put("customer",common.isNullOrEmpty(ob.customer)?(orrs.length>0?orrs[0].attribute6:null):ob.customer)
        insert_map.put("gpi_no",common.isNullOrEmpty(row.gpi_no)?(orrs.length>0?orrs[0].attribute2:null):row.gpi_no)
        insert_map.put("customer_pi_number",row.customer_pi_number)
        insert_map.put("early_pickup_date",common.isNullOrEmpty(ob.early_pickup_date)?(orrs.length>0?orrs[0].early_pickup_date:null):ob.early_pickup_date)
        insert_map.put("put_away_zone",row.put_away_zone)
        shipment_line_list.add(insert_map)
        var order_relase_gid_list=$.queryService.select("order_movement").eq("shipment_gid","TRINA."+shipment_xid).findAll("order_release_gid")
        if (order_relase_gid_list.length){
           var gid_list= $.queryService.select("order_movement_query").eq("order_release_gid",order_relase_gid_list[0].order_release_gid).ne("shipment_gid","TRINA."+shipment_xid).ne("sm__attribute_number4","4").findAll("shipment_gid","sm__attribute_number4")
           if (gid_list.length){
               var insert_map2=common.hashMap()
               insert_map2.put("shipment_gid",gid_list[0].shipment_gid)
               insert_map2.put("order_base_line_gid",row.order_base_line_gid)
               insert_map2.put("lot_no",row.lot_no)
               insert_map2.put("qty",row.unreleased_qty)
               insert_map2.put("pallets",row.unreleased_pallets)
               insert_map2.put("packaged_item_gid",packaged_item_gid)
               insert_map2.put("packaged_item_xid",common.isNullOrEmpty(packaged_item_gid)?null:packaged_item_gid.replace("TRINA.",""))
               if (gid_list[0].sm__attribute_number4=='3'){
                   insert_map2.put("source_location_gid",ob.port_of_load_location_gid)
                   insert_map2.put("dest_location_gid",ob.port_of_dis_location_gid)
               }else if(gid_list[0].sm__attribute_number4=='4'){
                   insert_map2.put("source_location_gid",ob.port_of_dis_location_gid)
                   insert_map2.put("dest_location_gid",row.dest_location_gid)
               }else if(gid_list[0].sm__attribute_number4=='2'){
                   insert_map2.put("source_location_gid",row.source_location_gid)
                   insert_map2.put("dest_location_gid",ob.port_of_load_location_gid)
               }else{
                   insert_map2.put("source_location_gid",row.source_location_gid)
                   insert_map2.put("dest_location_gid",row.dest_location_gid)
               }
               insert_map2.put("package",row.package)
               insert_map2.put("domain_name","TRINA")
               insert_map2.put("insert_date",$.now())
               insert_map2.put("insert_user",$.userName)
               insert_map2.put("free_qty",row.free_qty)
               insert_map2.put("power",row.power)
               insert_map2.put("current_grading",row.current_grading)
               insert_map2.put("so",row.so)
               insert_map2.put("so_line_no",row.so_line_no)
               insert_map2.put("customer",common.isNullOrEmpty(ob.customer)?(orrs.length>0?orrs[0].attribute6:null):ob.customer)
               insert_map2.put("gpi_no",common.isNullOrEmpty(row.gpi_no)?(orrs.length>0?orrs[0].attribute2:null):row.gpi_no)
               insert_map2.put("customer_pi_number",row.customer_pi_number)
               insert_map2.put("early_pickup_date",common.isNullOrEmpty(ob.early_pickup_date)?(orrs.length>0?orrs[0].early_pickup_date:null):ob.early_pickup_date)
               insert_map2.put("put_away_zone",row.put_away_zone)
               shipment_line_list.add(insert_map2)
           }
           //添加订单明细
           var orl_map=common.hashMap()
           logmsg("=====此时row为"+common.toJson(row))
           var length=0
           var lengths=$.queryService.select("order_release_line").eq("order_release_gid",order_relase_gid_list[0].order_release_gid).findAll()
           if (lengths.length){
               length=lengths.length
           }
           length+=count
           var order_release_line_xid = order_relase_gid_list[0].order_release_gid.replace("TRINA.","") + '-' + common.PrefixInteger(length+1,3);
           orl_map.put("order_release_line_gid","TRINA."+order_release_line_xid)
           orl_map.put("order_release_line_xid",order_release_line_xid)
           orl_map.put("order_release_gid",order_relase_gid_list[0].order_release_gid)
           orl_map.put("obl_gid",row.order_base_line_gid)
           orl_map.put("free_qty",row.free_qty)
           if(row.free_qty>0){
               orl_map.put("is_free_qty","1")
           }
           orl_map.put("weight",row.weight_per_pallet)
           orl_map.put("weight_uom_code","KG")
           orl_map.put("weight_base",'0')
           orl_map.put("volume",row.volume_per_pallet)
           orl_map.put("volume_uom_code","CUMTR")
           orl_map.put("volume_base","0")
           orl_map.put("declared_value","0")
           orl_map.put("declared_value_base","0")
           orl_map.put("declared_value_currency_gid","USD")
           orl_map.put("initial_item_gid",packaged_item_gid)
           orl_map.put("packaging_unit_count",row.unreleased_pallets)
           orl_map.put("item_package_count",row.unreleased_qty)
           orl_map.put("packaged_item_gid",packaged_item_gid)
           orl_map.put("free_along_side","0")
           orl_map.put("free_along_side_base","0")
           orl_map.put("haz_net_expl_cntnt_wt_uom_code","LB")
           orl_map.put("haz_net_expl_content_wt_base","0")
           orl_map.put("haz_is_limited_quantity","N")
           orl_map.put("haz_is_reportable_quantity","N")
           orl_map.put("haz_is_toxic_inhalation","N")
           orl_map.put("haz_is_passenger_aircraft_forb","N")
           orl_map.put("haz_is_commercial_aircraft_for","N")
           orl_map.put("haz_is_oil_contained","N")
           orl_map.put("is_drawback","N")
           orl_map.put("billed_quantity","0")
           orl_map.put("price_per_unit","0")
           orl_map.put("price_per_unit_base","0")
           orl_map.put("price_per_unit_currency_gid","USD")
           orl_map.put("total_billed_amt","0")
           orl_map.put("total_billed_amt_base","0")
           orl_map.put("total_billed_amt_currency_gid","USD")
           orl_map.put("haz_is_nos","N")
           orl_map.put("haz_is_marine_pollutant","N")
           orl_map.put("haz_all_packed","N")
           orl_map.put("haz_is_overpack","N")
           orl_map.put("haz_packing_count","1")
           orl_map.put("is_split_allowed","Y")
           orl_map.put("attribute2",parseFloat((row.total_w*row.unreleased_qty)/row.qty).toFixed(4))
           orl_map.put("attribute3",row.lot_no)
           orl_map.put("attribute5",(_isNullOrEmpty(row.power) ? 0 : row.power))
           orl_map.put("domain_name","TRINA")
           orl_map.put("insert_user",$.userName)
           orl_map.put("put_away_zone",row.reservoir_area)
           orl_list.add(orl_map)

        }
        index_i++
        count++
        row.released_qty=qty_item.released_qty+row.unreleased_qty
        row.unreleased_qty=qty_item.unreleased_qty-row.unreleased_qty
    })
    //更新运单的总功率和qty
    $.queryService.createUpdate("shipment").eq("shipment_gid",shipment.shipment_gid).set("attribute_number7",shipment.attribute_number7+shipment_total_power).set("total_item_package_count",shipment.total_item_package_count+shipment_unreleased_qty).update()
    //插入运单明细
    if (shipment_line_list.length){
        logmsg("======运单明细为"+common.toJson(shipment_line_list))
        $.queryService.batchInsert("shipment_line", shipment_line_list);
    }
    //插入订单明细
    if (orl_list.length){
        logmsg("======订单明细为"+common.toJson(orl_list))
        $.queryService.batchInsert("order_release_line", orl_list);
    }

    //更新基础订单明细的发放数量
    logmsg("=====row为"+common.toJson(rows))
    $.queryService.batchUpdate("order_base_line",rows,"unreleased_qty","released_qty");
    logmsg("========ob_gid_set"+ob_gid_set)
    ob_gid_set.forEach(function (order_base_gid) {
        var select_obl_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_order_base_line where scp_deleted!='Y' and order_base_gid = '"+ order_base_gid +"'";
        logmsg("======select_obl_sql======" + select_obl_sql);
        var select_obl_list = $.queryService.jdbcTemplate.queryForList(select_obl_sql);
        logmsg("======select_obl_list======" + select_obl_list);
        if (select_obl_list.size() <= 0) {
            throw '出错，请联系管理员处理'
        }else {
            if (select_obl_list[0].released_sum.toString() == select_obl_list[0].qty_sum.toString()) {
                // 全部发放
                $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("released_qty",select_obl_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
            }else if (select_obl_list[0].unreleased_sum.toString() == select_obl_list[0].qty_sum.toString()) {
                // 未发放
                $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","new").update();
            }else {
                // 部分发放
                $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("released_qty",select_obl_list[0].released_sum).set("unreleased_qty",select_obl_list[0].unreleased_sum).set("status","partial_released").update();
            }
        }
    })

    //调用装车计划接口(添加条件为出库结果为否)
    var shipments= $.queryService.select("shipment_query").eq("shipment_xid",shipment_xid).findAll()
    if ((shipments[0].attribute_number4=="1" || shipments[0].attribute_number4=="3") && shipments[0].is_outgoing=='0'){
        common.resolve_loading_plan_result($,shipments)
    }else if(shipments[0].attribute_number4=="2"){
        var order_relase_gid_list=$.queryService.select("order_movement").eq("shipment_gid","TRINA."+shipment_xid).findAll("order_release_gid")
        if (order_relase_gid_list.length){
            var gid_list= $.queryService.select("order_movement_query").eq("order_release_gid",order_relase_gid_list[0].order_release_gid).ne("shipment_gid","TRINA."+shipment_xid).ne("sm__attribute_number4","4").findAll("shipment_gid")
            if (gid_list.length){
                shipments= $.queryService.select("shipment_query").eq("shipment_gid",gid_list[0].shipment_gid).eq("is_outgoing","0").findAll()
                if (shipment.length){
                    common.resolve_loading_plan_result($,shipments)
                }
            }
        }
    }
    logmsg("=======添加至运单结束")
    response.code = "none";
    response.message = "添加成功";


}

//更新取消状态
actions.change_scp_change_status = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var sp_gid_list=common.arrayList()
    rows.forEach(function (row) {
        sp_gid_list.add(row.shipping_advice_gid)
    })
    //更新勾选的发货通知的改单状态为【取消(已确认)】
    $.queryService.createUpdate("shipping_advice").in("shipping_advice_gid", sp_gid_list).set("scp_change_status","DELETED_HANDLED").update()
    //将发货通知明细及后续明细删除标识都更新
    //更新发货通知明细删除标识
    $.queryService.createUpdate("shipping_advice_line").in("shipping_advice_gid", sp_gid_list).set("scp_deleted","Y").update()
    //更新基础基础订单明细
    $.queryService.createUpdate("order_base_line").in("shipping_advice_gid", sp_gid_list).set("scp_deleted","Y").update()
    //更新订单明细的删除标识
    var obl_gid_list=$.queryService.select("order_base_line").in("shipping_advice_gid", sp_gid_list).findAll("order_base_line_gid")
    if (obl_gid_list.length){
        var obl_gid_list1=common.arrayList()
        obl_gid_list.forEach(function (obl_gid) {
            obl_gid_list1.add(obl_gid.order_base_line_gid)
        })
        logmsg("========基础订单明细gid列表为"+common.toJson(obl_gid_list1))
        $.queryService.createUpdate("order_release_line").in("obl_gid", obl_gid_list1).set("scp_deleted","Y").update()
        //更新运单明细的删除标识
        $.queryService.createUpdate("shipment_line").in("order_base_line_gid", obl_gid_list1).set("scp_deleted","Y").update()

    }
    var order_bases=$.queryService.select("order_base").in("shipping_advice_gid",sp_gid_list).findAll("order_base_gid")
    var order_base_gid_list=common.arrayList()
    order_bases.forEach(function (ob) {
        order_base_gid_list.add(ob.order_base_gid)
    })
    logmsg("======order_base_gid_list"+common.toJson(order_base_gid_list))
    if (order_base_gid_list.length > 0) {
      var shipment=$.queryService.select("shipment_query").in("order_base_gid",order_base_gid_list).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
      logmsg("======运单信息为"+common.toJson(shipment))
      //调用装车计划接口并生成日志
      if (shipment.length){
        common.resolve_loading_plan_result($,shipment)
      }
    }
    response.code = "none";
    response.message = "更新成功";


}
//打开修改结算公司页面
actions.batch_update_clearing_company_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length>1){
        rows[0].attribute3=""
        rows[0].attribute4=""
        rows[0]._TX_CODE="I"
    }
    var user = $.userName;
    //要展示的结算公司数据
    var ac_set=common.arrayList()
    var basemodel_ids=$.queryService.select("basemodel_line").eq("gl_user_gid",user).findAll("basemodel_id")
    //所有基础数据主键
    var basemodel_list=common.arrayList()
    if (basemodel_ids.length){
        basemodel_ids.forEach(function (base) {
            basemodel_list.add(base.basemodel_id)
        })
        logmsg("========该账号对应的basemodel的ID为"+common.toJson(basemodel_list))
        //基础数据对应的bu
        var bus=common.arrayList()
        var bus_des=$.queryService.select("basemodel").in("id",basemodel_list).findAll("des")
        if (bus_des.length){
            bus_des.forEach(function (bs) {
                bus.add(bs.des)
            })
            logmsg("========该账号对应的bu为"+common.toJson(bus))
            var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").in("sou1",bus).findAll("des");
            if (bu_check_list.length){
                bu_check_list.forEach(function (bu_check) {
                    ac_set.add(bu_check.des)
                })
            }
        }

    }
    logmsg("=====要展示的结算公司数据为"+common.toJson(ac_set))
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'clearing_company_data',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'clearing_company_data.showDialog',
        'rawEventData': 'data'
    }))
}
//更新勾选运单的结算公司
actions.batch_update_clearing_company = function($,namespace, request, response) {
    var aux = request.body.aux;
    var ac_set=aux.attribute3
    var attribute4=aux.attribute4
    if (common.isNullOrEmpty(ac_set)){
        throw '账套必填！'
    }
    if (common.isNullOrEmpty(attribute4)){
        throw '成本中心必填！'
    }
    var rows=aux.rows
    var bu=""
    var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll("sou1");
    if (bu_check_list.length){
        bu=bu_check_list[0].sou1
    }else{
        bu=null
    }
    var erp_ids= $.queryService.select("erp_id").eq("code",ac_set).findAll();
    rows.forEach(function (row) {
        //更新结算公司
        row.attribute3_before=row.attribute3
        row.attribute3=ac_set
        //更新bu
        row.bu=bu
        //更新账套对应的id
        row.attribute_number9=erp_ids.length?erp_ids[0].id:row.attribute_number9
        //更新预算号
        var return_map = common.getBudgetId($,ac_set,attribute4,row.parcel_zone,common.hashMap(),common.hashMap())
        row.attribute18 = return_map.budget_id;
        if (common.isNullOrEmpty(return_map.budget_id)){
                throw '根据'+row.shipment_xid+'的结算公司:'+ac_set+",成本中心:"+row.attribute4+"和类型:"+row.parcel_zone.substring(2)+"没有匹配到预算号,请联系管理员维护"
        }
        row.attribute4=attribute4
        logmsg("======="+row.shipment_xid+"的预算号为"+row.attribute18)

    })
    logmsg("=========要更新运单结算公司啦")
    $.queryService.batchUpdate("shipment",rows,"attribute3_before","attribute3","bu","attribute_number9","attribute18","attribute4");

    response.code = "none";
    response.message = "更新成功";
}