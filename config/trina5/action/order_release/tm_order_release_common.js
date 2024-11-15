function logmsg(msg) {
    common.getLogger("**********tm_order_release_common.js**********").info(msg);
}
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
    var error_message = '';

    for (var i = 0; i < rows.length; i++) {
        // 1、状态校验
        if (rows[i].confirm_status == 'OR_CONFIRMED') {
            error1_list.add(rows[i].order_no);
            continue;
        }
        if (rows[i].dispatch_status == 'OR_PLANNED') {
            error2_list.add(rows[i].order_no);
            continue;
        }
        // 2、车型/箱型、运输方式校验
        if (_isNullOrEmpty(rows[i].equipment)) {
            error_message = error_message + '订单['+ rows[i].order_no +']的车型/箱型为空,无法确认;'
            continue;
        }
        if (_isNullOrEmpty(rows[i].transport_mode)) {
            error_message = error_message + '订单['+ rows[i].order_no +']的运输方式为空，无法确认;'
            continue;
        }
        // 3、订单类型、运输方式、箱型/车型、国际贸易条款、提货地、目的地、国际起运港、校验及分段
        if (rows[i].order_type == '国内支架') {
            // 3.1、国内支架为一段
            rows[i].confirm_status = 'OR_CONFIRMED';
            rows[i].support_line = '1LEG';
            success_list.add(rows[i].order_no);
            update_list.add(rows[i]);
        }else if (rows[i].order_type == '国际支架'){
            // 国际支架贸易条款非空校验
            if (_isNullOrEmpty(rows[i].inco_term)) {
                //error_message = error_message + '订单['+ rows[i].order_no +']的贸易条款为空，无法确认;'
                error_message += $.getProject().getMessageSourceAccessor().getMessage("response.tm_support_or_confirm.inco_term_is_null", [rows[i].order_no], "默认内容");
                continue;
            }
            if (rows[i].transport_mode == '陆运') {
                // 3.2、陆运为一段
                rows[i].confirm_status = 'OR_CONFIRMED';
                rows[i].support_line = '1LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else if (rows[i].equipment == 'LCL' || rows[i].equipment == 'AIR') {
                // 3.3、空运/拼柜为一段
                rows[i].confirm_status = 'OR_CONFIRMED';
                rows[i].support_line = '1LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else if (rows[i].inco_term.toString().indexOf('F')==0){
                // 3.4、F条款为一段
                rows[i].confirm_status = 'OR_CONFIRMED';
                rows[i].support_line = '1LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else if (rows[i].inco_term.toString().indexOf('D')==0) {
                // 3.5、D条款为三段
                rows[i].confirm_status = 'OR_CONFIRMED';
                rows[i].support_line = '2LEG';
                success_list.add(rows[i].order_no);
                update_list.add(rows[i]);
            }else {
                // 3.6、其他为两段
                rows[i].confirm_status = 'OR_CONFIRMED';
                rows[i].support_line = '2LEG';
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

    for (var i = 0; i < rows.length; i++) {
        // 1、校验订单确认状态和批量调度状态
        if (rows[i].confirm_status != 'OR_CONFIRMED') {
            error1_list.add(rows[i].order_no);
            continue;
        }
        if (rows[i].dispatch_status == 'OR_PLANNED') {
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
        rows[i].confirm_status = 'OR_CANCEL';
        success_list.add(rows[i].order_no);
        update_list.add(rows[i]);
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
}

