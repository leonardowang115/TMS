function logmsg(msg) {
    common.getLogger("**********scp_shipping_advice_common.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//自提车辆登记--打开panel
actions.scp_shipping_advice_pickup_vehicle_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var datas=$.queryService.select("sp_pickup_vehicle").eq("shipping_advice_refer_id",row.shipping_advice_refer_id).findAll()
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'sp_pickup_vehicle_data',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'sp_pickup_vehicle_data.showDialog',
        'rawEventData': 'data'
    }))
}
// 发货通知-自提车辆登记确认
actions.sp_pickup_vehicle_data_confirm = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows = aux.rows;
    $.queryService.delete("sp_pickup_vehicle").eq("shipping_advice_refer_id",rows[0].shipping_advice_refer_id).execute();
    var pickup_vehicle_data = aux.pickup_vehicle_data.rows;
    var pickup_vehicle_list = common.arrayList();
    pickup_vehicle_data.forEach(function(line){
        var insert_map = common.hashMap()

        insert_map.put("truck_no",line.truck_no);
        insert_map.put("driver",line.driver);
        insert_map.put("driver_tel",line.driver_tel);
        insert_map.put("early_pickup_date",line.early_pickup_date);
        insert_map.put("remark",line.remark);
        insert_map.put("shipping_advice_refer_id",rows[0].shipping_advice_refer_id)
        pickup_vehicle_list.add(insert_map)

        if (_isNullOrEmpty(line.truck_no)) {
            throw '车牌号不能为空'
        }
    })

    // 校验勾选的数据中是否有非EXW业务的数据
    // 1、分组查询所有勾选的发货通知下的贸易条款
    var list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("inco_term","EXW").eq("shipping_advice_id",rows[0].id).findAll("id")
    if (list.size() <= 0) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.sp_pickup_vehicle_data_confirm.no_exw_data");
    }else {
        // 没问题，直接更新
        $.queryService.batchInsert("sp_pickup_vehicle",pickup_vehicle_list);
        response.code = 'none';
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.sp_pickup_vehicle_data_confirm.success");
    }
    // 发送邮件
    //scpPickupVehicleEmailFunc($,rows,aux)
    //更新发送自提邮箱标记
    $.queryService.createUpdate("tm_scp_shipping_advice").eq("id", rows[0].id).set("zt_status", "1").set("is_send_email", "1").set("is_scp_update","0").update()
}
// 发货通知-自提车辆登记导入
actions.scp_exw_truck_query_import = function($,namespace, request, response) {
    var rows = request.body.selectedRows
    var error_msg = '';

    if (_isNullOrEmpty(rows)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.import_no_data");
    }
    var sd_refer_id_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var header = rows[i].header;
        sd_refer_id_list.add(header.shipping_advice_refer_id);
    }
    var head_check_list = $.queryService.select("tm_scp_shipping_advice").in("shipping_advice_refer_id",sd_refer_id_list).findAll("shipping_advice_refer_id","id");
    var true_gid_list = common.arrayList();
    var fail_xid_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var flag = false;
        for (var j = 0; j < head_check_list.length; j++) {
            if (rows[i].header.shipping_advice_refer_id == head_check_list[j].shipping_advice_refer_id) {
                flag = true;
                break;
            }
        }
        if (flag) {
            rows[i].header.id=head_check_list[j].id
            true_gid_list.add(rows[i])
        }else {
            fail_xid_list.add(rows[i].header.shipping_advice_refer_id)
        }
    }
    if (fail_xid_list.length > 0) {
        var args=[fail_xid_list]
        error_msg =$.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.no_sa", args, "默认内容");
    }

    // 2、循环存在的发货通知，检查是否存在无EXW业务明细的发货通知
    var sd_id_list = common.arrayList();
    for (var i = 0; i < true_gid_list.length; i++) {
        var header = true_gid_list[i].header;
        sd_id_list.add(header.id);
    }
    if (sd_id_list.length <= 0) {
        throw error_msg;
    }
    logmsg("=====发货通知id为"+sd_id_list)
    var check_list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("inco_term","EXW").in("shipping_advice_id",sd_id_list).findAll("id","inco_term")

    if (check_list.size() <= 0) {
        throw error_msg +sd_refer_id_list + $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.no_exw_line_data");
    }else {
        if (check_list.size() >= sd_id_list.length) {
            // 只可能小于等于，不可能大于
            // 全部数据均可录入--true_gid_list操作插表
            var pickup_vehicle_list = common.arrayList();
            var msg_xid_list = common.arrayList()
            var delete_gid_list = common.arrayList();
            for (var i = 0; i < true_gid_list.length; i++) {
                var header = true_gid_list[i].header;
                var line = true_gid_list[i].line.rows;
                for (var j = 0; j < line.length; j++) {
                    var insert_map = common.hashMap();
                    insert_map.put("truck_no",line[j].truck_no);
                    insert_map.put("driver",line[j].driver);
                    insert_map.put("driver_tel",line[j].driver_tel);
                    insert_map.put("early_pickup_date",line[j].early_pickup_date);
                    insert_map.put("remark",line[j].remark);
                    insert_map.put("shipping_advice_refer_id",header.shipping_advice_refer_id)
                    if (_isNullOrEmpty(line[j].truck_no)) {
                        //error_msg = error_msg + '第'+ (line[j]._row_num + 1) +'行车牌号不能为空;'
                        var args=[line[j]._row_num + 1]
                        error_msg = error_msg +$.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.truck_no_not_empty", args, "默认内容");
                    }else {
                        pickup_vehicle_list.add(insert_map)
                        delete_gid_list.add(header.shipping_advice_refer_id);
                        msg_xid_list.add(header.shipping_advice_refer_id);
                    }
                }
            }
            if (pickup_vehicle_list.length > 0) {
                $.queryService.delete("sp_pickup_vehicle").in("shipping_advice_refer_id",delete_gid_list).execute();
                $.queryService.batchInsert("sp_pickup_vehicle",pickup_vehicle_list);
                // 发送邮件
                //pickupVehicleEmailFunc($,pickup_vehicle_list)
                response.code = 'error';
                response.message = msg_xid_list + $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.import_success") + error_msg;
            }else {
                throw error_msg;
            }
        }else {
            // 存在无exw明细的数据
            var true_gid_list1 = common.arrayList();
            var fail_xid_list1 = common.arrayList();
            for (var i = 0; i < true_gid_list.length; i++) {
                var flag = false;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].id == (true_gid_list[i].header.id)){
                        flag = true;
                        break;
                    }
                }
                if (flag) {
                    true_gid_list1.add(true_gid_list[i])
                }else {
                    fail_xid_list1.add(true_gid_list[i].header.shipping_advice_refer_id)
                }
            }
            if (fail_xid_list1.length > 0) {
                error_msg = error_msg + fail_xid_list1+$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.no_exw_line_data");
            }
            if (true_gid_list1.length <= 0) {
                throw error_msg;
            }
            var pickup_vehicle_list = common.arrayList();
            var delete_gid_list = common.arrayList();
            var msg_xid_list = common.arrayList();
            for (var i = 0; i < true_gid_list1.length; i++) {
                var header = true_gid_list1[i].header;
                var line = true_gid_list1[i].line.rows;
                for (var j = 0; j < line.length; j++) {
                    var insert_map = common.hashMap();
                    insert_map.put("truck_no",line[j].truck_no);
                    insert_map.put("driver",line[j].driver);
                    insert_map.put("driver_tel",line[j].driver_tel);
                    insert_map.put("early_pickup_date",line[j].early_pickup_date);
                    insert_map.put("remark",line[j].remark);
                    insert_map.put("shipping_advice_refer_id",header.shipping_advice_refer_id)
                    if (_isNullOrEmpty(line[j].truck_no)) {
                        var args=[line[j]._row_num + 1]
                        error_msg = error_msg +$.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.truck_no_not_empty", args, "默认内容");
                    }else {
                        delete_gid_list.add(header.shipping_advice_refer_id);
                        msg_xid_list.add(header.shipping_advice_refer_id);
                        pickup_vehicle_list.add(insert_map)
                    }
                }
            }
            if (pickup_vehicle_list.length > 0) {
                $.queryService.delete("sp_pickup_vehicle").in("shipping_advice_refer_id",delete_gid_list).execute();
                $.queryService.batchInsert("sp_pickup_vehicle",pickup_vehicle_list);
                // 发送邮件
                //pickupVehicleEmailFunc($,pickup_vehicle_list)
                response.code = 'error';
                response.message = msg_xid_list + $.getProject().getMessageSourceAccessor().getMessage("response.scp_exw_truck_query_import.import_success") + error_msg;
            }else {
                throw error_msg;
            }
        }
        //更新发货通知发邮件标志
        $.queryService.createUpdate("tm_scp_shipping_advice").in("id", sd_id_list).set("zt_status","1").set("is_send_email","1").set("is_scp_update","0").update()
    }
}