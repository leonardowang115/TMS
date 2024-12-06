function logmsg(msg) {
    common.getLogger("**********scp_shipping_advice_grant.js**********").info(msg);
}
//发货通知-按通知发放
actions.bpmSaReleaseToObByLot = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====发货通知-按通知发放开始=====");
    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var args=[row.shipping_advice_no]
        // 2、查询对应发货通知明细
        var linesData = $.queryService.select("tm_bpm_shipping_advice_line").eq("shipping_advice_no",row.shipping_advice_no).findAll();
        if (linesData.size() > 0) {
            // 23-02-09  同一发货通知内有不同贸易条款则不可按通知发放
            var check_term_count = 0;
            var check_term_map = common.hashMap();
            for (var j = 0; j < linesData.length; j++) {
                if (_isNullOrEmpty(check_term_map[linesData[j].inco_term])) {
                    check_term_map[linesData[j].inco_term] = 1;
                    check_term_count++;
                }
            }
            if (_isNullOrEmpty(row.order_type)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.order_type_not_empty", args, "默认内容");
            }
            var check_term_map_length = 0;
            for (var key in check_term_map) {
                check_term_map_length++;
            }
            if (row.order_type.indexOf('国际') >= 0) {
                if (check_term_map_length > 1 && _isNullOrEmpty(check_term_map.get("EXW"))) {
                    // 有多种贸易条款，且不包含EXW，则报错
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }else if (check_term_map_length > 2 && check_term_map.get("EXW") == 1) {
                    // 有EXW条款，但是超过2种贸易条款，则报错
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }else if (check_term_map_length == 1 && check_term_map.get("EXW") == 1) {
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.only_exw_inco_term", args, "默认内容");

                }
            }else {
                if (check_term_map_length > 1) {
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }
            }
            // 3、生成运输基础订单头
            var order_release_no = bpmCreateOrderRelease($,row,linesData[0]);
            // 4、生成运输订单明细
            logmsg("生成运输订单明细"+order_release_no)

            var total_map = common.bpmCreateOrderReleaseLine($,linesData,order_release_no);
            // 5、更新运输订单头的总功率和总片数
            // var total_mw = bpmStrIsNullOrEmpty(total_map.power) ? 0 : (total_map.power/1000000).toFixed(4);
            // $.queryService.createUpdate("tm_order_release").eq("order_release_no",order_release_no).set("power",total_mw).update();
        }else {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.released", args, "默认内容");
        }
        // 5、更新发货通知未发放数量及状态
        $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",row.total_number).set("unreleased_qty",0).set("released_pallets",row.total_pallets).set("unreleased_pallets",0).set("status","released").update();
        //更新发货通知明细
        var line_list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("shipping_advice_no",row.shipping_advice_no).findAll()
        var update_line_list=common.arrayList();
        line_list.forEach(function (line) {
            line.put("released_qty",line.qty)
            line.put("unreleased_qty",0)
            line.put("released_pallets",line.pallets)
            line.put("unreleased_pallets",0)
            if (row.order_type.indexOf('国际') >= 0) {
                if (line.inco_term!='EXW'){
                    update_line_list.add(line)
                }
            }else{
                update_line_list.add(line)
            }
        })
        if (update_line_list.length){
            $.queryService.batchUpdate("tm_scp_shipping_advice_line", update_line_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")
        }
    }

    // 6、返回信息
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.released_success", args, "默认内容");
}

//发货通知发放生成基础订单
function bpmCreateOrderRelease($,head,line) {
    var order_release_no = $.businessNumberService.generateByCode("order_release_no");
    var order_release_map = common.hashMap();
    order_release_map.put("order_no",order_release_no); //基础订单号
    order_release_map.put("shipping_advice_id",head.shipping_advice_no); //发货通知ID
    order_release_map.put("order_type",head.order_type);  //订单类型
    order_release_map.put("rr_quarter",head.rr_quarter);  //销售确认季度
    order_release_map.put("channel",head.channel);  //销售类型
    order_release_map.put("create_date",head.create_date);  //创建日期
    order_release_map.put("region",head.region); //Region
    order_release_map.put("sales_area",head.sales_area); //销售区域
    order_release_map.put("customer",head.customer); //Customer 项目/客户
    order_release_map.put("customer_id",head.customer_id); //Customer 项目/客户
    order_release_map.put("pi_number",line.pi_number);  //GPI NO.
    order_release_map.put("opi_number",line.pi_number);  //OPI NO.
    order_release_map.put("inco_term",line.inco_term);  //贸易条款
    order_release_map.put("plan_arrange_date",head.plan_arrange_date); //计划放货日期
    order_release_map.put("released_qty",0);  //已发放数量--0
    order_release_map.put("clearing_company",line.ac_set);  //账套
    order_release_map.put("transport_mode",head.transport_mode); //运输方式
    order_release_map.put("business_type",head.business_type); //业务类型
    order_release_map.put("area_sub_no",head.area_sub_no); //区域细分
    order_release_map.put("release_batch",head.release_batch); //发货批次
    order_release_map.put("execute_bu",head.execute_bu); //执行bu
    order_release_map.put("dest_location_id",line.dest_location_id);  //目的地
    order_release_map.put("max_model",line.max_model);  //车型-最大车型
    order_release_map.put("log_work_group",head.log_work_group);  //物流工作组
    order_release_map.put("data_source",head.data_source);  //
    $.queryService.insert("tm_order_release",order_release_map);
    return order_release_no;
}
//发货通知生成运输订单明细
common.bpmCreateOrderReleaseLine = function($,linesData,order_release_no) {
    var order_release_line_map = common.hashMap(); //
    logmsg("生成运输订单明细"+order_release_no)
    var order_release = $.queryService.select("tm_order_release").eq("order_no",order_release_no).findAll();
    order_release_line_map.put("order_no",order_release_no);
    order_release_line_map.put("shipping_advice_line_id",linesData[0].shipping_advice_line_no);
    order_release_line_map.put("order_release_id",order_release[0].id);
    order_release_line_map.put("order_line_no",linesData[0].shipping_advice_line_no);//行号
    order_release_line_map.put("product_name",linesData[0].product_name);//货物名称
    order_release_line_map.put("shipping_advice_no",linesData[0].shipping_advice_no);//发货通知号
    order_release_line_map.put("source_location_name",linesData[0].source_location_name);//提货地
    // map.put("warehouse_refer_code",0);//仓库编码
    // map.put("warehouse_name",0);//仓库名称
    order_release_line_map.put("lot_no",linesData[0].lot_no);//柜号
    // map.put("free_qty",0);//免费片数
    order_release_line_map.put("qty",linesData[0].qty);//数量
    order_release_line_map.put("power",linesData[0].power);//单片功率
    order_release_line_map.put("volume",linesData[0].volume);//单个体积
    order_release_line_map.put("weight",linesData[0].gross_weight);//单个重量
    order_release_line_map.put("pallets",linesData[0].pallets);//托数
    order_release_line_map.put("length",linesData[0].length);//长
    order_release_line_map.put("width",linesData[0].width);//宽
    order_release_line_map.put("height",linesData[0].height);//高
    // map.put("volume_per_pallet",0);//单托体积
    // order_release_line_map.put("weight_per_pallet",linesData[0].gross_weight);//单托重量
    $.queryService.insert("tm_order_release_line",order_release_line_map);
}
//判断数字是否未填
function bpmStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}
//发货通知-取消发放
actions.bpmSaReleaseCancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====取消发放开始=====" + rows);
    var sd_id_list=common.arrayList()
    for (var i = 0; i < rows.length; i++) {
        sd_id_list.add(rows[i].shipping_advice_no)
    }
    //判断不能
    logmsg("=====取消发放开始====="+sd_id_list)
    var status_list=common.arrayList()
    status_list.add("new")
    status_list.add("release_cancel")
    var ob_no_list=$.queryService.select("tm_order_release_query").in("shipping_advice_no",sd_id_list).findAll("order_no")
    if (ob_no_list.size() > 0) {
        var args=[ob_no_list[0].order_release_no]
        throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseCancel.not_new_or_cancel", args, "默认内容");
    }

    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        //校验对应的基础订单是否生成订舱委托事件
        // 2、更新发货通知明细的 已发放数量为0，未发放数量为qty
        var sdl_list=$.queryService.select("tm_bpm_shipping_advice_line").eq("shipping_advice_no",row.shipping_advice_no).findAll()
        sdl_list.forEach(function (item){
            item.put("released_qty",0)
            item.put("unreleased_qty",item.qty)
            item.put("released_pallets",0)
            item.put("unreleased_pallets",item.pallets)
        })
        $.queryService.batchUpdate("tm_bpm_shipping_advice_line", sdl_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")

        // 3、删除基础订单及明细
        $.queryService.delete("tm_order_release").eq("shipping_advice_id",row.shipping_advice_no).execute();
        $.queryService.delete("tm_order_release_line").eq("shipping_advice_no",row.shipping_advice_no).execute();
        // 4、回调发货通知头状态及发放总数量
        row.put("released_qty",0)
        row.put("unreleased_qty",row.qty)
        row.put("status","release_cancel")
        $.queryService.update("tm_bpm_shipping_advice",row,"released_qty","unreleased_qty","status")

    }

    // 6、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseCancel.back_success");

}
