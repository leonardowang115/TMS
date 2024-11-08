function logmsg(msg) {
    common.getLogger("**********tm_order_base_common.js**********").info(msg);
}
//基础订单-退回发货通知
actions.tmObReturnToSa = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipping_advice_id_map = common.hashMap(); //用于记录涉及到的发货通知gid

    // 1、循环基础订单
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var args=[row.order_base_no]
        if((row.booking_status=='unbooking') && (row.status=='release_cancel' || row.status=='new')){
            var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",row.id).orderBy("insert_date","DESC").findAll("bl_event_code");
            if (bl_event_list.length>0){
                for (var j = 0; j < bl_event_list.length; j++) {
                    if(bl_event_list[j].bl_event_code=='booking_commission'){
                        throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.booking_commission_already");
                    }else if(bl_event_list[j].bl_event_code=='booking_cancel'){
                        break;
                    }
                }
            }
        }else {
            throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.booking_or_grant");
        }
        // 2、查询对应基础订单明细
        var linesData = $.queryService.select("tm_order_base_line").eq("order_base_id",row.id).findAll();
        if (linesData.size() > 0) {
            // 3、循环基础订单明细
            for (var j = 0; j < linesData.length; j++) {
                // 4、分别回退至发货通知明细
                var sal_item=$.queryService.select("tm_scp_shipping_advice_line").eq("id",linesData[j].shipping_advice_line_id).findAll()[0]
                sal_item.put("released_qty",sal_item.released_qty-sal_item.qty)
                sal_item.put("unreleased_qty",sal_item.unreleased_qty+sal_item.qty)
                sal_item.put("released_pallets",sal_item.released_pallets-sal_item.pallets)
                sal_item.put("unreleased_pallets",sal_item.unreleased_pallets+sal_item.pallets)
                $.queryService.update("tm_scp_shipping_advice_line",sal_item,"released_qty","unreleased_qty","released_pallets","unreleased_pallets");

                // 5、记录发货通知gid
                if (!shipping_advice_id_map[linesData[j].shipping_advice_id]) {
                    shipping_advice_id_map[linesData[j].shipping_advice_id] = linesData[j].shipping_advice_id;
                }
            }
        }else {
            throw row.order_base_no+$.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.no_line_data");
        }
        // 6、、删除基础订单及明细
        $.queryService.delete("tm_order_base").eq("id",row.id).execute();
        $.queryService.delete("tm_order_base_line").eq("order_base_id",row.id).execute();
    }

    // 7、循环记录的发货通知gid，更新对应发放数量及状态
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
        if (scpStrIsNullOrEmpty(released_sum==null?null:released_sum.toString())) {
            //发放总数为0或为空-取消发放/未发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","release_cancel").update();
        }else {
            //发放总数不为0或不为空-部分发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",shipping_advice_id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("released_pallets",released_sum1).set("unreleased_pallets",unreleased_sum1).set("status","partial_released").update();
        }
    }

    // 8、返回信息
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tmObReturnToSa.success");
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}