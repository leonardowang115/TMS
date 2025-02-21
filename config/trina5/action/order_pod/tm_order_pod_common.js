function logmsg(msg) {
    common.getLogger("**********tm_order_pod_common.js**********").info(msg);
}
common.emailMessage = Java.type("jodd.mail.EmailMessage")
var Collectors = Java.type("java.util.stream.Collectors");
common.email = Java.type("jodd.mail.Email")
var System = Java.type("java.lang.System");
//国内回单-回单确认按钮
actions.tm_lw_pod_confirm = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var pod_id_list=common.arrayList()
    var shipemnt_id_list=common.arrayList()
    rows.forEach(function (item){
        pod_id_list.add(item.id)
        shipemnt_id_list.add(item.sp__id)
    })
    $.queryService.createUpdate("tm_lw_pod")
        .in("id",pod_id_list)
        .set("confirm_status","CONFIRMED")
        .update();
    //运单也进行确认
    if(shipemnt_id_list.size()>0){
        common.tm_generate_settlement($,rows[0].execute_bu,shipemnt_id_list)
    }
}

//国内回单-上传pod
actions.tm_upload_pod_file = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var file=aux.pod_file
    var pod_id_list=common.arrayList()
    rows.forEach(function (row) {
        pod_id_list.add(row.id)
    })
    $.queryService.createUpdate("tm_lw_pod").in("id", pod_id_list)
        .set("image_group", file)
        .set("pod_status", "uploaded")
        .update()
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_upload_loading_bill.success");
}
//海外pod-审核pod
actions.tm_lw_pod_lotline_approve_pod = function($,namespace, request, response) {
    logmsg("===========tm_lw_pod_lotline_approve_pod========");
    var rows = request.body.selectedRows;
    var user_name = $.userName;

    for (var i = 0; i < rows.length; i++) {
        rows[i].pod_status = "approved";
        rows[i].approved_user = user_name;
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"pod_status","approved_user");

    response.code = 'none';
    response.message = 'success';
}

//海外pod-退回pod
actions.tm_lw_pod_lotline_reject_pod = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    for (var i = 0; i < rows.length; i++) {
        rows[i].pod_status = "returned"
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"pod_status");

    response.code = 'none';
    response.message = 'success';
}


//海外pod-承运商变更
actions.tm_lw_pod_lotline_changeServ = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;

    for (var i = 0; i < rows.length; i++) {
        rows[i].carrier = aux.carrier
        rows[i].carrier_id = aux.carrier_id
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"carrier","carrier_id");

    response.code = 'none';
    response.message = 'success';
}


//pod签收日期--批量更新
actions.tmPodSignDateUpdatePanelSubmit = function($,namespace, request, response) {
    logmsg("=======tmPodSignDateUpdatePanelSubmit========");
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=======aux========" + aux);
    var sign_date = aux.sign_date
    if (common.isNullOrEmpty(sign_date)) {
        // 请选择签收时间
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_verify"))
    }
    //构造更新语句
    var nowDate = common.now();
    var userName = $.userName;
    var upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(sign_date).getTime()))/(1000*60*60*24)).toFixed(2);
    if (upload_to_sign_time < 0) {
        // throw '签收时间不能晚于当前时间'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
    }
    for (var i = 0; i < rows.length; i++) {
        rows[i].sign_date = sign_date;
        rows[i].sign_date_change_date = nowDate;
        rows[i].sign_date_change_user = userName;
    }
    logmsg("=======rows========" + rows);

    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"sign_date","sign_date_change_date","sign_date_change_user");

    //返回信息
    response.code = "none";
    response.message ="success";
}


// 批量导入更新签收日期
actions.tm_pod_lotline_import_action = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var update_list = common.arrayList();
    var nowDate = common.now();
    var userName = $.userName;

    for (var i = 0; i < rows.length; i++) {
        var row = rows[i].header
        var lotno = row.lotno;
        var qty = row.qty;
        var so = row.so;
        var sign_date = row.sign_date;

        if (common.isNullOrEmpty(sign_date)) {
            // 请填写签收时间
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_input_verify"))
        }
        var upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(sign_date).getTime()))/(1000*60*60*24)).toFixed(2);
        if (upload_to_sign_time < 0) {
            // throw '签收时间不能晚于当前时间'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
        }

        var checkData = $.queryService.select("tm_lw_pod_lotline").eq("lot_no",lotno).eq("qty",qty).eq("so",so).findAll();
        for (var j = 0; j < checkData.length; j++) {
            if (checkData[j].pod_status != 'approved' && checkData[j].pod_status != 'returned' && checkData[j].pod_status != 'uploaded' && checkData[j].pod_status != 'submitted') {
                break;
            }
            if (common.isNullOrEmpty(checkData[j].image_group)) {
                break;
            }
            checkData[j].sign_date = sign_date;
            checkData[j].sign_date_change_date = nowDate;
            checkData[j].sign_date_change_user = userName;
            update_list.add(checkData[j])
        }
    }
    if (update_list.length > 0) {
        $.queryService.batchUpdate("lw_pod_lotline",update_list,"sign_date","sign_date_change_date","sign_date_change_user");
    }

    //返回信息
    response.code = "none";
    response.message ="success";
}


//海外pod关闭/打开
actions.tm_lw_pod_lotline_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    if (rows.length <= 0) {
        throw '请勾选数据操作';
    }

    var ids_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        ids_list.add(row.id);
    }

    if (rows[0].pod_status=='unuploaded') {
        //关闭
        $.queryService.createUpdate("tm_lw_pod_lotline").in("id",ids_list).set("pod_status","closed").update();
    }else {
        // 打开
        $.queryService.createUpdate("tm_lw_pod_lotline").in("id",ids_list).set("pod_status","unuploaded").update();
    }
    //返回信息
    response.code = "none";
    response.message ="success";
}
// 查询对应运单预计到达时间超过三天还没有上传pod的回单,按照运单所属承运商纬度进行邮件通知
tasks.local_rta_over_three_days_send_email = function ($, taskContext, args) {
    // 查询对应运单预计到达时间超过三天还没有上传pod的回单,按照运单所属承运商纬度进行邮件通知
    var sql="SELECT p.source_location_name,p.dest_location_name,s.shipment_no,s.local_eta,s.carrier FROM tri_tm_lw_pod p JOIN tri_tm_shipment s ON p.shipment_no = s.shipment_no WHERE p.pod_status='unuploaded' and s.local_eta < SYSDATE - 3 and s.order_type='国内组件' ";
    var datas = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("查询到的数据为"+common.toJson(datas))
    common.send_pod_not_upload_email($,datas)
}
tasks.local_rta_over_three_days_send_email.transaction = true;//加入事务控制
//运单预计到达时间超过三天未上传pod邮件提醒
common.send_pod_not_upload_email=function ($,datas){
    var emailList=common.arrayList()
    var carrier_map = datas.stream().collect(Collectors.groupingBy(function (item) {
        return item.CARRIER==null?"":item.CARRIER
    }));
    var title="运单未及时上传pod预警邮件";
    carrier_map.forEach(function (key,list){
        var carrier_list=$.queryService.select("md_contact_with_carrier").eq("party__name",key).eq("party__type","carrier").findAll()
        logmsg("查询到的carrier_list为"+common.toJson(carrier_list))
        var email_list=common.arrayList()
        logmsg("carrier_list"+carrier_list.size())
        if (carrier_list.size()>0){
            carrier_list.forEach(function (son){
                email_list.add(son.email)
            })
        }
        logmsg("接收邮件地址为"+email_list)
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>您好，你有以下运单未上传pod,请及时上传</h4>"

        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000'>运单号</th><th style='border:0.5px solid #000000'>始发地</th><th style='border:0.5px solid #000000'>目的地</th><th style='border:0.5px solid #000000'>预计到达时间</th></tr>"
        for (var k = 0; k < list.length; k++) {
            list[k].LOCAL_ETA = common.isNullOrEmpty(list[k].LOCAL_ETA) ? '' : common.formatDateTime(common.parseDateTime(list[k].LOCAL_ETA.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td  style='border:0.5px solid #000000'>"+ list[k].SHIPMENT_NO +"</td><td  style='border:0.5px solid #000000'>"+ list[k].SOURCE_LOCATION_NAME +"</td><td  style='border:0.5px solid #000000'>"+ list[k].DEST_LOCATION_NAME +"</td><td  style='border:0.5px solid #000000'>"+ list[k].LOCAL_ETA +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        messageEmailService.send(title, content, email_list, null, "eu_email_account");//标题、内容、收件人、附件、消息配置代码
    })
}


//海外pod上传pod-打开panel
actions.tmPodLotLineUploadOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var weight_map = common.hashMap();
    weight_map.put("sign_time",common.now());
    weight_map.put("image_group",null);

    if (rows.length <= 0) {
        // throw '请勾选回单数据'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.pod_lotline_verify"))
    }
    for (var i = 0; i < rows.length; i++) {
        if (common.isNullOrEmpty(rows[i].sign_qty) || rows[i].sign_qty == 0) {
            rows[i].sign_qty = rows[i].qty;
        }
    }
    //构造panel的空数组数据
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'testData',
        'value': {
            rows: rows
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'testData.showDialog',
        'rawEventData': 'data'
    }))
    var map1 = {
        "name": "weightData",
        "value": weight_map
    };
    response.appendData(map1);
    response.appendCode('dataset');
}

//海外pod上传pod-确认按钮
actions.tmPodLotUpload = function($,namespace, request, response) {
    var aux = request.body.aux;
    logmsg("============aux============" + aux)
    var testData = aux.testData.rows;
    var rows = aux.rows;
    var weightData = aux.weightData;
    var sign_time = weightData.sign_time;
    var image_group = weightData.image_group;
    var upload_to_sign_time = 0;
    var user = $.userName;
    logmsg("============sign_time============" + sign_time)
    logmsg("============image_group============" + image_group)

    if (testData.length <= 0) {
        // throw '出错，请刷新后重试'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
    }
    if (common.isNullOrEmpty(sign_time)) {
        // throw '请选择签收时间'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_verify"))
    }else {
        upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(sign_time).getTime()))/(1000*60*60*24)).toFixed(2);
        if (upload_to_sign_time < 0) {
            // throw '签收时间不能晚于当前时间'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
        }
    }
    if (common.isNullOrEmpty(image_group)) {
        // throw '请上传图片'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_upload_verify"))
    }else {
        // 文件格式校验
        var file_list = image_group.split('|');
        for (var i = 0; i < file_list.length; i++) {
            // 增加文件名不能有=号校验
            var filename_check =  file_list[i].split('=');
            if (filename_check.length > 2) {
                // 文件名不能有=号
                throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
            }
            var file_check = file_list[i].split('.');
            if (file_check[file_check.length-1] != 'jpg' && file_check[file_check.length-1] != 'png' && file_check[file_check.length-1] != 'pdf' && file_check[file_check.length-1] != 'JPG' && file_check[file_check.length-1] != 'PNG' && file_check[file_check.length-1] != 'PDF') {
                // throw '只能上传jpg/png/pdf类型的文件'
                throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_verify"))
            }
        }
    }

    for (var i = 0; i < testData.length; i++) {
        var lot_line = testData[i];
        if (common.isNullOrEmpty(lot_line.sign_qty) || lot_line.sign_qty == 0) {
            // throw '请填写签收数量'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.sign_qty_verify"))
        }
        if (common.isNullOrEmpty(lot_line.image_group)) {
            lot_line.put("image_group",image_group);
        }else {
            lot_line.put("image_group",lot_line.image_group+"|"+image_group);
        }
        lot_line.put("pod_status","uploaded");
        lot_line.put("sign_date",sign_time);
        lot_line.put("pod_update",common.now());
        lot_line.put("pod_update_user",user);
        lot_line.put("upload_to_sign_time",upload_to_sign_time);
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline", testData, "image_group","pod_status","sign_qty","sign_date","pod_update","pod_update_user","upload_to_sign_time");

    response.code = 'none';
    response.message = 'Upload completed.'
}

//海外pod删除pod
actions.tm_lw_pod_lotline_deletePOD = function($,namespace, request, response) {
    logmsg("===========tm_lw_pod_lotline_deletePOD========");
    var rows = request.body.selectedRows;

    for (var i = 0; i < rows.length; i++) {
        rows[i].sign_qty = null
        rows[i].image_group = null
        rows[i].pod_update = null
        rows[i].pod_update_user = null
        rows[i].sign_date = null
        rows[i].pod_status = "unuploaded"
        rows[i].upload_to_sign_time = null
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"pod_status","image_group","sign_qty","sign_date","pod_update","pod_update_user","upload_to_sign_time");

    response.code = 'none';
    response.message = 'success';
}
//海外pod提交pod
actions.tm_lw_pod_lotline_submitPOD = function($,namespace, request, response) {
    logmsg("===========tm_lw_pod_lotline_submitPOD========");
    var rows = request.body.selectedRows;

    for (var i = 0; i < rows.length; i++) {
        rows[i].pod_status = "submitted"
        if (rows[i].qty != rows[i].sign_qty) {
            // throw '签收数量和出库数量不一致，不能提交POD'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.sign_qty_mate_verify"))
        }
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"pod_status");

    response.code = 'none';
    response.message = 'success';
}