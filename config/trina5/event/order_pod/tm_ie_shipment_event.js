function logmsg(msg) {
    common.getLogger("**********tm_ie_shipment_event.js**********").info(msg);
}
/*lw_pod回单签收数据新增之前*/
eventHandlers.tm_ie_shipmentstatusQueryInsertBefore = function ($, event) {
    var header = event.data.data.header;
    logmsg("进入回单签收数据之前的方法了--")
    var ie_list=$.queryService.select("tm_ie_shipmentstatus").eq('pod_no',header.pod_no).findAll("sign_qty")
    var count=0
    if (ie_list.length){
        ie_list.forEach(function (ie) {
            count+=parseInt(ie.sign_qty)
        })
    }
    count+=parseInt(header.sign_qty)
    //更新到头上的签收数量
    $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
        .set("sign_qty", count).update()
    if (common.isNullOrEmpty(header.status_code_gid)) {
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.status_code_verify"))
    }

    if(common.isNullOrEmpty(header.remark) && header.sign_status=='异常签收'){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.remark_verify")
    }
    if(header.sign_status=='异常签收'){
        $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
            .set("sign_status", '异常签收').update()
    }

    if (common.isNullOrEmpty(header.sign_time)) {
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.eventdate_verify"))
    }

    if (header.status_code_gid == 'TRINA.POD_MANUAL'){
        if (common.isNullOrEmpty(header.image_address)) {
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.image_verify"))
        }
    }
}

// 汇总ie_shipmentstatus到lw_pod
eventHandlers.tm_ie_shipmentstatusQueryInsertAfter = function ($, event) {
    var header = event.data.data.header
    var status_code = header.status_code_gid

    //处理 POD的数量、图片汇总到LW_POD
    if (status_code == 'TRINA.POD_APP'  ||  status_code == 'TRINA.POD_MANUAL'  ) {
        //寻找所有 shipment_gid和 attribute13相同的POD上传记录
        var existingIeRows = $.queryService.select("tm_ie_shipmentstatus")
            .eq('pod_no',header.pod_no)
            .and('tm_ie_shipmentstatus.status_code_gid=? OR tm_ie_shipmentstatus.status_code_gid=?', ['status_code_gid','status_code_gid'],['TRINA.POD_APP','TRINA.POD_MANUAL'])
            .findAll()
        logger.debug("*************** existingIeRows *******************"+existingIeRows)
        var image_group = ""
        var pod_count = 0
        var pod_status= "false"

        existingIeRows.forEach(function(existingIeRow){
            //图片链接合并，POD数量合计，状态更新
            if (!common.isNullOrEmpty((existingIeRow.get("image_address")))) {
                image_group += existingIeRow.get("image_address") + "|"
                pod_count ++
                pod_status = "uploaded"
            }
        })
        if(image_group) image_group = image_group.substring(0,image_group.length-1)

        //更新到 lw_pod  图片 、POD数量合计、状态

        var lw_pod= $.queryService.select("tm_lw_pod")
            .eq("id",header.pod_no)
            .find()

        lw_pod.put("pod_count",pod_count)
        lw_pod.put("pod_status",pod_status)
        lw_pod.put("image_group",image_group)
        if (image_group) {
            //lw_pod.put("erp_status","未提交")
            $.queryService.createUpdate("tm_lw_pod")
                .eq("id",header.pod_no)
                .set("pod_count",pod_count)
                .set("pod_status",pod_status)
                .set("image_group",image_group)
                .set("erp_status","未提交")
                .update();
        }else{
            $.queryService.createUpdate("tm_lw_pod")
                .eq("id",header.pod_no)
                .set("pod_count",pod_count)
                .set("pod_status",pod_status)
                .set("image_group",image_group)
                .update();
        }
        /*if (!$.queryService.update("lw_pod",lw_pod,"pod_count","pod_status","image_group","erp_status")) {
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
        }*/

        // POD上传校验运单签收时间customer_sign_time
        var shipments = $.queryService.select("tm_shipment").eq("shipment_no",lw_pod.shipment_no).findAll();
        if (shipments.size() > 0) {
            if (shipments[0].customer_sign_time) {
                var customer_sign_time = new Date(shipments[0].customer_sign_time).getTime();
                var sign_time = new Date(header.sign_time).getTime();
                if (sign_time > customer_sign_time) {
                    logmsg("====更新了运单的签收时间")
                    shipments[0].customer_sign_time = header.sign_time;
                    $.queryService.update("tm_shipment",shipments[0],"customer_sign_time");
                }
            }else {
                logmsg("====更新了运单的签收时间1")
                shipments[0].customer_sign_time = header.sign_time;
                $.queryService.update("tm_shipment",shipments[0],"customer_sign_time");
            }
        }
    }
}

//回单管理删除pod之后
eventHandlers.tm_ie_shipmentstatusDeleteAfter = function ($, event) {
    var header = event.data.data.header;

    var ie_list=$.queryService.select("tm_ie_shipmentstatus").eq('pod_no',header.pod_no).findAll("sign_qty","sign_status")
    var count=0
    var sign_status_count=0
    if (ie_list.length){
        ie_list.forEach(function (ie) {
            count+=parseInt(ie.sign_qty)
            if(ie.sign_status=='正常签收'){
                sign_status_count++
            }
        })
    }
    if(sign_status_count==ie_list.size()){
        $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
            .set("sign_qty", count)
            .set("sign_status", "正常签收")
            .update()
    }else{
        $.queryService.createUpdate("tm_lw_pod").eq("id", header.pod_no)
            .set("sign_qty", count).update()
    }

}
