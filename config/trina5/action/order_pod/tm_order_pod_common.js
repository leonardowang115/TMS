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
  response.code = 'none';
  response.message = 'success';
}

//国内回单-回单驳回按钮
actions.tm_lw_pod_reject = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var pod_id_list=common.arrayList()
    var shipemnt_id_list=common.arrayList()
    rows.forEach(function (item){
        pod_id_list.add(item.id)
        shipemnt_id_list.add(item.sp__id)
    })
    $.queryService.createUpdate("tm_lw_pod")
        .in("id",pod_id_list)
        .set("confirm_status","REJECT")
        .update();
  response.code = 'none';
  response.message = 'success';
}

//国内回单-上传pod
actions.tm_upload_pod_file = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var file=aux.pod_file
    logmsg("====file的值为"+file)
    var split_files = file.split("|");
    logmsg("====split_files"+split_files)
    logmsg("====split_files_length"+split_files.length)
    //var pod_id_list=common.arrayList()
    rows.forEach(function (row) {
        //pod_id_list.add(row.id)
        var file_name=""
        if(split_files.length>1){
            for (var i = 0; i < split_files.length; i++) {
                var name_code_list=split_files[i].split("=")
                file_name+=row.pod_no+"_"+row.sp__bl_no+"_"+(i+1)+"."+name_code_list[0].split(".")[1]+"="+name_code_list[1]+"|"
                $.queryService.createUpdate("document").eq("code",name_code_list[1]).set("filename",row.pod_no+"_"+row.sp__bl_no+"_"+(i+1)+"."+name_code_list[0].split(".")[1]).update()
            }
            file_name=file_name.substring(0,file_name.lastIndexOf("|"))
            logmsg("===多file_name为"+file_name)
        }else{
            var name_code_list=file.split("=")
            file_name=row.pod_no+"_"+row.sp__bl_no+"_"+split_files.length+"."+name_code_list[0].split(".")[1]+"="+name_code_list[1]
            $.queryService.createUpdate("document").eq("code",name_code_list[1]).set("filename",row.pod_no+"_"+row.sp__bl_no+"_"+split_files.length+"."+name_code_list[0].split(".")[1]).update()
            logmsg("===file_name为"+file_name)
        }
        $.queryService.createUpdate("tm_lw_pod").eq("id", row.id)
            .set("image_group", file_name)
            .set("pod_status", "uploaded")
            .update()
    })
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_upload_loading_bill.success");
}
//海外pod-审核pod
actions.tm_lw_pod_lotline_approve_pod = function($,namespace, request, response) {
    logmsg("===========tm_lw_pod_lotline_approve_pod========");
    var rows = request.body.selectedRows;
    var user_name = $.userName;
    var nowDate = common.now();

    for (var i = 0; i < rows.length; i++) {
        rows[i].pod_status = "approved";
        rows[i].approved_user = user_name;
        rows[i].approved_time=nowDate
    }
    $.queryService.batchUpdate("tm_lw_pod_lotline",rows,"pod_status","approved_user","approved_time");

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
    var sql="SELECT p.source_location_name,p.dest_location_name,s.shipment_no,s.local_eta,s.carrier,s.carrier_id FROM tri_tm_lw_pod p JOIN tri_tm_shipment s ON p.shipment_no = s.shipment_no WHERE p.pod_status='unuploaded' and s.local_eta < SYSDATE - 3 and s.order_type='国内组件' ";
    var datas = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("查询到的数据为"+common.toJson(datas))
    common.send_pod_not_upload_email($,datas)
}
tasks.local_rta_over_three_days_send_email.transaction = true;//加入事务控制
//运单预计到达时间超过三天未上传pod邮件提醒
common.send_pod_not_upload_email=function ($,datas){
    var emailList=common.arrayList()
    var carrier_map = datas.stream().collect(Collectors.groupingBy(function (item) {
        return item.carrier_id==null?"":item.carrier_id
    }));
    var title="运单未及时上传pod预警邮件";
    carrier_map.forEach(function (key,list){
        var carrier_list=$.queryService.select("md_contact_with_carrier").eq("party__id",key).eq("party__type","carrier").findAll()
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
        var logwireHost = common.get_preference($,'LogwireHost', '');
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('dade.dong@greaconsulting.com')
            title="运单未及时上传pod预警邮件(测试)";
            messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content, email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }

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

//海外pod-批量上传POD
actions.tm_pod_lotline_batch_upload = function($,namespace, request, response) {
    logmsg("===========海外pod-批量上传POD========开始");
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=======rows=======" + rows);
    logmsg("=======aux=======" + aux);
    var update_list = common.arrayList();
    var upload_to_sign_time = 0;

    if (common.isNullOrEmpty(aux) || common.isNullOrEmpty(aux.file)) {
        // throw '请上传文件'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_empty_verify"))
    }
    if (common.isNullOrEmpty(aux.sign_time)) {
        // throw '请填写签收时间'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_input_verify"))
    }else {
        upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(aux.eventdate).getTime()))/(1000*60*60*24)).toFixed(2);
        if (upload_to_sign_time < 0) {
            // throw '签收时间不能晚于当前时间'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
        }
    }

    var file = aux.file;
    var file_list = file.split('|');
    logmsg("=======file_list为=======" + file_list);
    for (var i = 0; i < file_list.length; i++) {
        // 文件格式校验
        var file_check = file_list[i].split('.');
        if (file_check[file_check.length-1] != 'jpg' && file_check[file_check.length-1] != 'png' && file_check[file_check.length-1] != 'pdf' && file_check[file_check.length-1] != 'JPG' && file_check[file_check.length-1] != 'PNG' && file_check[file_check.length-1] != 'PDF') {
            // throw '只能上传jpg/png/pdf类型文件'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_verify"))
        }

        var files = file_list[i].split('=');
        if (files.length > 2) {
            // throw '文件名不能有=号'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
        }
        var file_name = files[0];
        var file_url = files[1];
        logmsg("=======file_name=======" + file_name);
        logmsg("=======file_url=======" + file_url);
        // 根据文件名匹配装箱数据
        var file_name_list = file_name.split('_');
        var lw_pod_lotline_list = common.arrayList();
        var lotno;  //lot号
        var qty;  //数量
        var leavetime; //出库日期
        if (file_name_list.length > 3) {
            // throw '文件名不合规，请按照[柜号_数量_日期]格式命名'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify2"))
        }else if (file_name_list.length == 3) {
            // 命名正确-柜号_数量_日期
            lotno = file_name_list[0];
            qty = file_name_list[1];
            leavetime = file_name_list[2].split('.')[0];
            if (leavetime) {
                try {
                    var date_check = new Date(leavetime)
                } catch (e) {
                    logmsg("=======leavetime=======" + leavetime);
                    logmsg("=======e=======" + e);
                    // throw '时间格式不正确'
                    throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_date_verify"))
                }
            }
            var timeZone = new Date().getTimezoneOffset();
            logmsg("=======timeZone====1===" + timeZone);
            // var sql = "select * from tri_lw_pod_lotline where lotno = '"+ lotno +"' and qty = "+ qty +" and to_char(leavetime+1/3,'yyyy-mm-dd') = '"+ leavetime +"'";
            var sql = "select * from tri_tm_lw_pod_lotline where lot_no = '"+ lotno +"' and qty = "+ qty +" and to_char(leave_time-("+ timeZone +"/60/24),'yyyy-mm-dd') = '"+ leavetime +"'";
            lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
            logmsg("=======sql=======" + sql);
            logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
            if (lw_pod_lotline_list.size() <= 0) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']和出库时间['+ leavetime +']查询不到数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'],quantity ['+ qty +'] and date ['+ leavetime +']. Please correct or upload this file manually.';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']出庫日付['+ leavetime +']により、対応データが検索できないので、人工処理してください';
                var args = [file_name, lotno, qty, leavetime];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot_qty_time", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_date_verify"))+leavetime+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
            }else if (lw_pod_lotline_list.size() > 1) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']和出库时间['+ leavetime +']查询到多条数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Multiple pieces of data were found based on the batch ['+ lotno +'],quantity ['+ qty +'] and date['+ leavetime +']';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']出庫日付['+ leavetime +']によって、多数データが検索しました。人工で処理してください';
                var args = [file_name, lotno, qty, leavetime];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_datas_file_lot_qty_time", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify1"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_date_verify"))+leavetime+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify2")))
            }else {
                if (lw_pod_lotline_list[0].pod_status != 'unuploaded' && lw_pod_lotline_list[0].pod_status != 'returned') {
                    // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
                    // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
                    // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
                    var args = [file_name];
                    var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
                    logmsg("=======msg=======" + msg);
                    throw msg;

                    throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
                }
            }
        }else if (file_name_list.length == 2) {
            // 柜号_数量
            lotno = file_name_list[0];
            qty = file_name_list[1].split('.')[0];
            // lw_pod_lotline_list = $.queryService.select("lw_pod_lotlineQuery").eq("lotno",lotno).eq("qty",qty).findAll();
            var sql = "select * from tri_tm_lw_pod_lotline where lotno = '"+ lotno +"' and qty = "+ qty;
            lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
            logmsg("=======sql=======" + sql);
            logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
            if (lw_pod_lotline_list.size() <= 0) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']查询不到数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'] and quantity ['+ qty +']. Please correct or upload this file manually.';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']により、対応データが検索できないので、人工処理してください';
                var args = [file_name, lotno, qty];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot_qty", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify1"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
            }else if (lw_pod_lotline_list.size() > 1) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']查询到多条数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Multiple pieces of data were found based on the batch ['+ lotno +'] and quantity ['+ qty +']';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']によって、多数データが検索しました。人工で処理してください';
                var args = [file_name, lotno, qty];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_datas_file_lot_qty", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify1"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify1"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify2")))

            }else {
                if (lw_pod_lotline_list[0].pod_status != 'unuploaded' && lw_pod_lotline_list[0].pod_status != 'returned') {
                    // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
                    // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
                    // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
                    var args = [file_name];
                    var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
                    logmsg("=======msg=======" + msg);
                    throw msg;

                    throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
                }
            }
        }else if (file_name_list.length == 1) {
            // 柜号
            lotno = file_name_list[0].split('.')[0];
            lw_pod_lotline_list = $.queryService.select("tm_lw_pod_lotline").eq("lot_no",lotno).findAll();
            if (lw_pod_lotline_list.size() <= 0) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']查询不到数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +']. Please correct or upload this file manually.';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']により、対応データが検索できないので、人工処理してください';
                var args = [file_name, lotno];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
            }else if (lw_pod_lotline_list.size() > 1) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']查询到多条数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Multiple pieces of data were found based on the batch ['+ lotno +']';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']によって、多数データが検索しました。人工で処理してください';
                var args = [file_name, lotno];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_datas_file_lot", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify1"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify2")))
            }else {
                if (lw_pod_lotline_list[0].pod_status != 'unuploaded' && lw_pod_lotline_list[0].pod_status != 'returned') {
                    // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
                    // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
                    // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
                    var args = [file_name];
                    var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
                    logmsg("=======msg=======" + msg);
                    throw msg;

                    throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
                }
            }
        }else {
            // throw '出错，请重试'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
        }

        // 查询到数据，开始处理
        lw_pod_lotline_list[0].sign_qty = lw_pod_lotline_list[0].qty;
        lw_pod_lotline_list[0].put("image_group",file_list[i]);
        lw_pod_lotline_list[0].put("pod_status","uploaded");
        lw_pod_lotline_list[0].put("sign_date",aux.eventdate);
        lw_pod_lotline_list[0].put("pod_update",common.now());
        lw_pod_lotline_list[0].put("upload_to_sign_time",upload_to_sign_time);
        $.queryService.createUpdate("tm_lw_pod_lotline").eq("id",lw_pod_lotline_list[0].id)
            .set("image_group",file_list[i])
            .set("pod_status","uploaded")
            .set("sign_qty",lw_pod_lotline_list[0].qty)
            .set("sign_date",aux.sign_time)
            .set("pod_update",common.now())
            .set("pod_update_user",$.userName)
            .set("upload_to_sign_time",upload_to_sign_time)
            .update();
        update_list.add(lw_pod_lotline_list[0]);
    }
    logmsg("==========update_list==========" + update_list)
    response.code = 'none';
    response.message = 'Operation completed.';
}

//海外pod-批量上传POD批量上传POD(使用集装箱号匹配)
actions.tm_pod_lotline_batch_upload_by_containerNo = function($,namespace, request, response) {
    logmsg("===========tm_pod_lotline_batch_upload_by_containerNo========开始");
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=======rows=======" + rows);
    logmsg("=======aux=======" + aux);
    var update_list = common.arrayList();
    var upload_to_sign_time = 0;

    if (common.isNullOrEmpty(aux) || common.isNullOrEmpty(aux.file)) {
        // throw '请上传文件'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_empty_verify"))
    }
    if (common.isNullOrEmpty(aux.sign_date)) {
        // throw '请填写签收时间'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_input_verify"))
    }else {
        upload_to_sign_time = (parseFloat((new Date().getTime()) - (new Date(aux.eventdate).getTime()))/(1000*60*60*24)).toFixed(2);
        if (upload_to_sign_time < 0) {
            // throw '签收时间不能晚于当前时间'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.signdate_mate_now_verify"))
        }
    }

    var file = aux.file;
    var file_list = file.split('|');
    logmsg("=======file_list=======" + file_list);
    for (var i = 0; i < file_list.length; i++) {
        // 文件格式校验
        var file_check = file_list[i].split('.');
        if (file_check[file_check.length-1] != 'jpg' && file_check[file_check.length-1] != 'png' && file_check[file_check.length-1] != 'pdf' && file_check[file_check.length-1] != 'JPG' && file_check[file_check.length-1] != 'PNG' && file_check[file_check.length-1] != 'PDF') {
            // throw '只能上传jpg/png/pdf类型文件'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_verify"))
        }

        var files = file_list[i].split('=');
        if (files.length > 2) {
            // throw '文件名不能有=号'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify1"))
        }
        var file_name = files[0];
        var file_url = files[1];
        logmsg("=======file_name=======" + file_name);
        logmsg("=======file_url=======" + file_url);
        // 根据文件名匹配装箱数据
        var file_name_list = file_name.split('_');
        var lw_pod_lotline_list = common.arrayList();
        var containerno;  //集装箱号
        var qty;  //数量
        var leavetime; //出库日期
        if (file_name_list.length > 3) {
            // throw '文件名不合规，请按照[集装箱号_数量_日期]格式命名'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_name_verify3"))
        }else if (file_name_list.length == 3) {
            // 命名正确-集装箱号_数量_日期
            containerno = file_name_list[0];
            qty = file_name_list[1];
            leavetime = file_name_list[2].split('.')[0];
            if (leavetime) {
                try {
                    var date_check = new Date(leavetime)
                } catch (e) {
                    logmsg("=======leavetime=======" + leavetime);
                    logmsg("=======e=======" + e);
                    // throw '时间格式不正确'
                    throw ($.getProject().getMessageSourceAccessor().getMessage("response.files_date_verify"))
                }
            }
            var timeZone = new Date().getTimezoneOffset();
            logmsg("=======timeZone====1===" + timeZone);
            // var sql = "select * from tri_lw_pod_lotline where containerno = '"+ containerno +"' and qty = "+ qty +" and to_char(leavetime+1/3,'yyyy-mm-dd') = '"+ leavetime +"'";
            var sql = "select * from tri_tm_lw_pod_lotline where container_no = '"+ containerno +"' and qty = "+ qty +" and to_char(leave_time-("+ timeZone +"/60/24),'yyyy-mm-dd') = '"+ leavetime +"'";
            lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
            logmsg("=======sql=======" + sql);
            logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
            if (lw_pod_lotline_list.size() <= 0) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']和出库时间['+ leavetime +']查询不到数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'],quantity ['+ qty +'] and date ['+ leavetime +']. Please correct or upload this file manually.';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']出庫日付['+ leavetime +']により、対応データが検索できないので、人工処理してください';
                var args = [file_name, containerno, qty, leavetime];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_lot_qty_time1", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_container_verify"))+containerno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_date_verify"))+leavetime+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
            }else {
                //验证是否重复上传pod
                for (var j = 0; j < lw_pod_lotline_list.length; j++) {
                    if (lw_pod_lotline_list[j].pod_status != 'unuploaded' && lw_pod_lotline_list[j].pod_status != 'returned') {
                        var args = [file_name];
                        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
                        logmsg("=======msg=======" + msg);
                        throw msg;

                        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
                    }
                }

            }
        }else if (file_name_list.length == 2) {
            // 集装箱号_数量
            containerno = file_name_list[0];
            qty = file_name_list[1].split('.')[0];
            // lw_pod_lotline_list = $.queryService.select("lw_pod_lotlineQuery").eq("containerno",containerno).eq("qty",qty).findAll();
            var sql = "select * from tri_lw_pod_lotline where containerno = '"+ containerno +"' and qty = "+ qty;
            lw_pod_lotline_list = $.queryService.jdbcTemplate.queryForList(sql);
            logmsg("=======sql=======" + sql);
            logmsg("=======lw_pod_lotline_list=======" + lw_pod_lotline_list);
            if (lw_pod_lotline_list.size() <= 0) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']和数量['+ qty +']查询不到数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +'] and quantity ['+ qty +']. Please correct or upload this file manually.';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']数量['+ qty +']により、対応データが検索できないので、人工処理してください';
                var args = [file_name, containerno, qty];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_container_qty", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_container_verify"))+containerno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_qty_verify1"))+qty+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
            }else {
                for (var k = 0; k < lw_pod_lotline_list.length; k++){
                    if (lw_pod_lotline_list[k].pod_status != 'unuploaded' && lw_pod_lotline_list[k].pod_status != 'returned') {
                        // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
                        // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
                        // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
                        var args = [file_name];
                        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
                        logmsg("=======msg=======" + msg);
                        throw msg;

                        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
                    }
                }

            }
        }else if (file_name_list.length == 1) {
            // 柜号
            containerno = file_name_list[0].split('.')[0];
            lw_pod_lotline_list = $.queryService.select("tm_lw_pod_lotline").eq("container_no",containerno).findAll();
            if (lw_pod_lotline_list.size() <= 0) {
                // throw '根据文件名['+ file_name +']的柜号['+ lotno +']查询不到数据，请人工处理';
                // throw 'Based on file name['+ file_name +'],Cannot find the shipment record based on the batch ['+ lotno +']. Please correct or upload this file manually.';
                // throw 'ファイル名['+ file_name +']のコンテナ番号['+ lotno +']により、対応データが検索できないので、人工処理してください';
                var args = [file_name, containerno];
                var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_nodata_file_container", args, "默认内容");
                logmsg("=======msg=======" + msg);
                throw msg;

                throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_lot_verify"))+lotno+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify1")))
            }else {
                for (var l = 0; l < lw_pod_lotline_list.length; l++){
                    if (lw_pod_lotline_list[l].pod_status != 'unuploaded' && lw_pod_lotline_list[l].pod_status != 'returned') {
                        // throw '根据文件名['+ file_name +']，不可重复上传POD，请先删除后再上传';
                        // throw 'Based on file name['+ file_name +']. Do not upload duplicate PODs, please delete and upload again.';
                        // throw 'ファイル名['+ file_name +'] PODの重複アップロードは禁止、削除した後もう一度アップロードしてください';
                        var args = [file_name];
                        var msg = $.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_again", args, "默认内容");
                        logmsg("=======msg=======" + msg);
                        throw msg;

                        throw (($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_name_verify"))+file_name+($.getProject().getMessageSourceAccessor().getMessage("response.files_upload_msg_verify3")))
                    }
                }
            }
        }else {
            // throw '出错，请重试'
            throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
        }

        // 查询到数据，开始处理
        for (var m = 0; m < lw_pod_lotline_list.length; m++) {
            lw_pod_lotline_list[m].sign_qty = lw_pod_lotline_list[m].qty;
            lw_pod_lotline_list[m].put("image_group",file_list[i]);
            lw_pod_lotline_list[m].put("pod_status","uploaded");
            lw_pod_lotline_list[m].put("sign_date",aux.sign_date);
            lw_pod_lotline_list[m].put("pod_update",common.now());
            lw_pod_lotline_list[m].put("upload_to_sign_time",upload_to_sign_time);
            $.queryService.createUpdate("tm_lw_pod_lotline").eq("id",lw_pod_lotline_list[m].id)
                .set("image_group",file_list[i])
                .set("pod_status","uploaded")
                .set("sign_qty",lw_pod_lotline_list[m].qty)
                .set("sign_date",aux.sign_date)
                .set("pod_update",common.now())
                .set("pod_update_user",$.userName)
                .set("upload_to_sign_time",upload_to_sign_time)
                .update();
            update_list.add(lw_pod_lotline_list[m]);
        }
    }
    logmsg("==========update_list==========" + update_list)
    response.code = 'none';
    response.message = 'Operation completed.';
}
//定时任务推送pod数据到sf
tasks.podData_to_sf_task = function($, taskContext, args) {
    var interface_log_map = common.hashMap();
    try {
        var datas = common.get_podData_to_sf($);
        if (!common.isNullOrEmpty(datas)) {
            var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
            var result_json=adapterProtocolService.outputs(null,"podData_to_sf",datas);
            var json = common.tm_build_podData_to_sf_jsonObject($,datas)
            logmsg("============result_json===" + result_json);
            logmsg("=============json=======" + json);

            var result = JSON.parse(result_json)
            var bizcode = result.code;
            var bizmsg = result.message;
            logmsg("============result===" + result);
            logmsg("=============bizcode=======" + bizcode);
            logmsg("============bizmsg===" + bizmsg);
            if(bizcode==200 || bizcode=='200'){
                //调用成功
                interface_log_map.put("interface_status","10");	//接口状态-正常

                // 处理成功数据，更新状态
                // 1、成功状态
                var success_list = JSON.parse(bizmsg).success;
                var fail_list = JSON.parse(bizmsg).failed;
                logmsg("============success_list===" + success_list);
                var pod_list = common.arrayList();
                if (fail_list.length <= 0) {
                    for (var i = 0; i < datas.length; i++) {
                        pod_list.add(datas[i].pod_no);
                    }
                }else {
                    for (var i = 0; i < success_list.length; i++) {
                        pod_list.add(success_list[i].podNo);
                    }
                }
                if (pod_list.length > 0) {
                    $.queryService.createUpdate("tm_lw_pod").in("pod_no",pod_list).set("sf_status","已提交").update();
                }
                // 2、失败状态
                logmsg("============fail_list===" + fail_list);
                for (var i = 0; i < fail_list.length; i++) {
                    $.queryService.createUpdate("tm_lw_pod").in("pod_no",fail_list[i].podNo).set("sf_status","推送失败").set("sf_return",fail_list[i].message).update();
                }
            }else{
                //调用失败
                interface_log_map.put("error_message",bizmsg);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }
            interface_log_map.put("interface_code","tmspodtosf");	//接口代码
            interface_log_map.put("interface_name","POD传SF接口");	//接口描述
            interface_log_map.put("interface_type","HTTP");	//接口类型
            interface_log_map.put("external_system","SF");	//外部系统
            interface_log_map.put("interface_way","发起");	//接口方式
            interface_log_map.put("request_data",json);	//请求报文
            interface_log_map.put("response_data",result_json);	//响应报文
            $.queryService.insert("tm_interface_log",interface_log_map);
        }else {
            interface_log_map.put("error_message","无请求数据");	//异常信息
            interface_log_map.put("interface_status","20");	//接口状态-异常
            interface_log_map.put("interface_code","tmspodtosf");	//接口代码
            interface_log_map.put("interface_name","POD传SF接口");	//接口描述
            interface_log_map.put("interface_type","HTTP");	//接口类型
            interface_log_map.put("external_system","SF");	//外部系统
            interface_log_map.put("interface_way","发起");	//接口方式
            interface_log_map.put("request_data","");	//请求报文
            interface_log_map.put("response_data","");	//响应报文
            $.queryService.insert("tm_interface_log",interface_log_map);
        }
    } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        interface_log_map.put("interface_code","tmspodtosf");	//接口代码
        interface_log_map.put("interface_name","POD传SF接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","SF");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data","调用失败");	//请求报文
        interface_log_map.put("response_data","");	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    }
}
//查询的数据
common.get_podData_to_sf = function($) {
    logmsg("======get_podData_to_sf====开始==");
    var datas = common.arrayList();

    var inland_pod_sql = "SELECT * from tm_bl_pod_to_sf_view";
    var inland_pod = $.queryService.jdbcTemplate.queryForList(inland_pod_sql);
    logmsg("=============inland_pod_sql============" + inland_pod_sql);
    logmsg("=============inland_pod============" + inland_pod);
    logmsg("=============inland_pod.length============" + inland_pod.length);
    inland_pod = tmSplitImagePathForSf(inland_pod);

    datas.addAll(inland_pod);
    logmsg("======get_podData_to_sf======" + datas.length);
    if(datas!=null && datas.size()>0){
        return datas
    }else{
        return null
    }
}
//手动发送失败数据重推SF
actions.tm_sendPodToSf = function($,namespace, request, response) {
    logmsg("========tm_sendPodToSf========start=======")
    var rows = request.body.selectedRows;
    var interface_log_map = common.hashMap();
    logmsg("==========rows==========" + rows);
    try {
        if (rows.length > 0) {
            var pod_no_str = '';
            for (var i = 0; i < rows.length; i++) {
                if (i == 0) {
                    pod_no_str = "'" + rows[i].pod_no + "'";
                }else {
                    pod_no_str = pod_no_str + ",'" + rows[i].pod_no + "'";
                }
            }
            var datas = common.arrayList();

            var inland_pod_sql = "SELECT pod_no,"
                +"to_char(image_path) image_path,"
                +"pi_no"  //签收日期
                +" FROM (select TLP.POD_NO as pod_no,"
                +" iess.image_address as image_path,"
                +" bs.pi_no as pi_no"
                +" from tri_tm_lw_pod tlp"
                +" left join tri_tm_ie_shipmentstatus iess"
                +" on iess.pod_no = tlp.id"
                +" left join tri_tm_shipment bs"
                +" on bs.shipment_no = tlp.shipment_no"
                +" WHERE iess.STATUS_CODE_GID IN ('TRINA.POD_APP', 'TRINA.POD_MANUAL')"
                +" and iess.image_address IS NOT NULL"
                +" and tlp.sf_status in ('未提交','推送失败')"
                +" and bs.pi_no is not null"
                +" and bs.pi_no like 'A%'"
                +" and bs.sales_area = 'RMA'"
                +" and TLP.POD_NO in ("+pod_no_str+")"
                +" order by iess.insert_date desc) where rownum <= 200";
            var inland_pod = $.queryService.jdbcTemplate.queryForList(inland_pod_sql);
            logmsg("=============inland_pod_sql============" + inland_pod_sql);
            logmsg("=============inland_pod============" + inland_pod);
            logmsg("=============inland_pod.length============" + inland_pod.length);
            inland_pod = tmSplitImagePathForSf(inland_pod);
            datas.addAll(inland_pod)
            logmsg("=============最终结果为============" + common.toJson(datas));

            if (datas.length > 0) {
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                var result_json=adapterProtocolService.outputs(null,"podData_to_sf",datas);
                var json = common.tm_build_podData_to_sf_jsonObject($,datas)
                logmsg("============result_json===" + result_json);
                logmsg("=============json=======" + json);

                var result = JSON.parse(result_json)
                var bizcode = result.code;
                var bizmsg = result.message;
                logmsg("============result===" + result);
                logmsg("=============bizcode=======" + bizcode);
                logmsg("============bizmsg===" + bizmsg);
                if(bizcode==200 || bizcode=='200'){
                    //调用成功
                    interface_log_map.put("interface_status","10");	//接口状态-正常

                    // 处理成功数据，更新状态
                    // 1、成功状态
                    var success_list = JSON.parse(bizmsg).success;
                    var fail_list = JSON.parse(bizmsg).failed;
                    logmsg("============success_list===" + success_list);
                    var pod_list = common.arrayList();
                    if (fail_list.length <= 0) {
                        for (var i = 0; i < datas.length; i++) {
                            pod_list.add(datas[i].pod_no);
                        }
                    }else {
                        for (var i = 0; i < success_list.length; i++) {
                            pod_list.add(success_list[i].podNo);
                        }
                    }
                    if (pod_list.length > 0) {
                        $.queryService.createUpdate("tm_lw_pod").in("pod_no",pod_list).set("sf_status","已提交").update();
                    }
                    // 2、失败状态
                    logmsg("============fail_list===" + fail_list);
                    for (var i = 0; i < fail_list.length; i++) {
                        $.queryService.createUpdate("tm_lw_pod").in("pod_no",fail_list[i].podNo).set("sf_status","推送失败").set("sf_return",fail_list[i].message).update();
                    }
                }else{
                    //调用失败
                    interface_log_map.put("error_message",bizmsg);	//异常信息
                    interface_log_map.put("interface_status","20");	//接口状态-异常
                }
                interface_log_map.put("interface_code","tmspodtosf");	//接口代码
                interface_log_map.put("interface_name","POD传SF接口");	//接口描述
                interface_log_map.put("interface_type","HTTP");	//接口类型
                interface_log_map.put("external_system","SF");	//外部系统
                interface_log_map.put("interface_way","发起");	//接口方式
                interface_log_map.put("request_data",json);	//请求报文
                interface_log_map.put("response_data",result_json);	//响应报文
                $.queryService.insert("tm_interface_log",interface_log_map);
            }else {
                interface_log_map.put("error_message","无请求数据");	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
                interface_log_map.put("interface_code","tmspodtosf");	//接口代码
                interface_log_map.put("interface_name","POD传SF接口");	//接口描述
                interface_log_map.put("interface_type","HTTP");	//接口类型
                interface_log_map.put("external_system","SF");	//外部系统
                interface_log_map.put("interface_way","发起");	//接口方式
                interface_log_map.put("request_data","");	//请求报文
                interface_log_map.put("response_data","");	//响应报文
                $.queryService.insert("tm_interface_log",interface_log_map);
            }
        }else {
            interface_log_map.put("error_message","无请求数据");	//异常信息
            interface_log_map.put("interface_status","10");	//接口状态-异常
            interface_log_map.put("interface_code","tmspodtosf");	//接口代码
            interface_log_map.put("interface_name","POD传SF接口");	//接口描述
            interface_log_map.put("interface_type","HTTP");	//接口类型
            interface_log_map.put("external_system","SF");	//外部系统
            interface_log_map.put("interface_way","发起");	//接口方式
            interface_log_map.put("request_data","");	//请求报文
            interface_log_map.put("response_data","");	//响应报文
            $.queryService.insert("tm_interface_log",interface_log_map);
        }
    } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        interface_log_map.put("interface_code","tmspodtosf");	//接口代码
        interface_log_map.put("interface_name","POD传SF接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","SF");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data","调用失败");	//请求报文
        interface_log_map.put("response_data","");	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    }
    response.code = 'none';
    response.message = '推送成功，请在日志中查看推送结果';
}
function tmSplitImagePathForSf(list) {
    for (var i = 0; i < list.length; i++) {
        var image_path = list[i].image_path;
        var files = image_path.split('|');
        var files_str = '';
        for (var j = 0; j < files.length; j++) {
            var spilt_list = files[j].split('=');
            if (j == 0) {
                files_str = ((spilt_list.length > 1) ? files[j].split('=')[1] : files[j]);
            }else {
                files_str = files_str + '|' + ((spilt_list.length > 1) ? files[j].split('=')[1] : files[j]);
            }
        }
        list[i].image_path = files_str;
    }
    logmsg("====list=======" + list)
    return list;
}
//pod推送sf报文组装公共方法
common.tm_build_podData_to_sf_jsonObject = function($,datas){
    logmsg("=======tm_build_podData_to_sf_jsonObject====开始===" + datas)
    logmsg("=======tm_build_podData_to_sf_jsonObject====datas.length===" + datas.length);
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var image_path = (common.isNullOrEmpty(data.image_path) ? '' : data.image_path.toString())
        var c_map = common.hashMap(
            "podNo",data.pod_no,
            "fileName",image_path,
            "piNo",data.pi_no
        )
        json_data.add(c_map)
    })
    var json = common.toJson(json_data)
    logmsg("====json=======" + json)
    return json;
}

//国内回单-批量下载pod
actions.tm_pod_batch_download = function($, namespace, request, response){
    var rows=request.body.selectedRows
    var pod_no_str=""
    rows.forEach(function (row){
        pod_no_str+=row.pod_no+"$"
    })
    pod_no_str=pod_no_str.substring(0, pod_no_str.length-1)
    logmsg("===回单号列表为"+pod_no_str)
    var url = "/handler/tm_pod_image_download?"+pod_no_str;
    response.code = "open";
    response.data = {
        url: url
    }
}
httpHandlers.tm_pod_image_download = function ($, httpRequest, httpResponse) {
    var queryString = httpRequest.getQueryString();
    queryString = Java.type("java.net.URLDecoder").decode(queryString,"UTF-8");
    print('请求参数'+queryString);
    var rawCover=queryString.split("$")
    logger.info("=========rawcover=========" + rawCover);
    var pod_no_list = common.arrayList();
    for (var i=0;i<rawCover.length;i++) {
        pod_no_list.add(rawCover[i]);
    }
    logger.info("=========pod_no_list=========" + pod_no_list);

    var pod_list=$.queryService.select("tm_lw_pod").in("pod_no",pod_no_list).findAll()
    logger.info("=========回单列表为=========" + common.toJson(pod_list));
    var pod_file_list=''
    pod_list.forEach(function (pod){
        var c = pod.image_group;
        if (!common.isNullOrEmpty(c)) {
            var files = c.split("|");
            var files_list = common.arrayList();
            for (var j = 0; j < files.length; j++) {
                var file = files[j].split("=");
                files_list.add(file[file.length-1])
            }

            for (var j = 0; j < files_list.length; j++) {
                if (pod_file_list == '') {
                    pod_file_list = files_list[j];
                } else {
                    pod_file_list +=  ","+files_list[j];
                }
            }
        }
    })
    var coverFiles = $.queryService.select("tm_doc_query").in("code",pod_file_list).findAll();
    print('得到的数据'+ coverFiles);
    if (coverFiles.length < 1) {
        httpResponse.setStatus(Java.type("javax.servlet.http.HttpServletResponse").SC_NOT_FOUND);
    } else {
        httpResponse.setContentType("application/x-msdownload" );
        // 下载的压缩文件名称 demo.zip 可修改
        httpResponse.setHeader("content-disposition", "attachment;filename=pod.zip");
        var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
        var ZipOutputStream = Java.type("org.apache.tools.zip.ZipOutputStream");
        var ZipEntry = Java.type("org.apache.tools.zip.ZipEntry");
        var zos = new ZipOutputStream(httpResponse.getOutputStream());
        for (var i=0;i<coverFiles.length;i++) {
            var bl_no=""
            pod_list.forEach(function (sp){
                if (sp.pod_file && sp.pod_file.indexOf(coverFiles[i].code)>=0){
                    if (common.isNullOrEmpty(bl_no)){
                        bl_no=sp.bl_no+"_"
                    }else if(bl_no.indexOf(sp.bl_no)>=0){
                        bl_no=bl_no
                    }else{
                        bl_no+=sp.bl_no+"_"
                    }
                }
            })
            var bytes = coverFiles[i].storage__data;
            if (common.isNullOrEmpty(bytes)) {
                continue;
            }
            var zet = new ZipEntry(bl_no+coverFiles[i].filename);
            zos.putNextEntry(zet);
            Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(bytes),zos);
            zos.setEncoding("gbk");
        }
        zos.close();
    }
}
httpHandlers.tm_pod_image_download.auth=true
httpHandlers.tm_pod_image_download.path='/tm_pod_image_download'


//打开更新运单号
actions.tm_update_shipment_no_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("====勾选的数据为"+common.toJson(rows[0]))
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'update_shipment_no_data',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'update_shipment_no_data.showDialog',
        'rawEventData': 'data'
    }))
}

//更新货单编号运单号
actions.tm_update_shipment_no = function($,namespace, request, response) {
    var aux = request.body.aux;
    var shipment_no=aux.update_shipment_no_data.shipment_no
    logmsg("=====aux的值为"+common.toJson(aux))
    if (common.isNullOrEmpty(shipment_no)){
        throw '运单号不能为空！'
    }else{
        var shipment_list=$.queryService.select("tm_shipment").eq("shipment_no",shipment_no).findAll("id")
        if(shipment_list.size()<=0){
            throw '填写的运单号'+shipment_no+"不存在,请检查"
        }else{
            var rows=aux.rows
            var row=rows[0]
            var origin_shipment_no=row.shipment_no
            $.queryService.createUpdate("tm_lw_pod").eq("id", row.id)
                .set("shipment_no", shipment_no)
                .set("shipment_id", shipment_list[0].id)
                .update()
            //对应的出库结果也更换到新的运单号下
            $.queryService.createUpdate("tm_shipment_loadbox").eq("pod_no",row.pod_no)
                .set("shipment_no", shipment_no)
                .set("shipment_id", shipment_list[0].id)
                .update()
            $.queryService.createUpdate("tm_ie_shipmentstatus").eq("pod_no",row.id)
                .set("shipment_no", shipment_no)
                .set("shipment_id", shipment_list[0].id)
                .update()
            //重新计算出库总功率等
            updateShipmentTotals($,origin_shipment_no)
            updateShipmentTotals($,shipment_no)
        }
    }
    response.code = "none";
    response.message = "更新成功";
}
//计算并更新运单总信息的公共函数
function updateShipmentTotals($,shipmentNo) {
    var loadList = $.queryService.select("tm_shipment_loadbox")
        .eq("shipment_no", shipmentNo)
        .findAll();
    var podList = $.queryService.select("tm_lw_pod").eq("shipment_no",shipmentNo).count();

    // 初始化统计值
    var totalOutboundPower = 0;
    var totalOutboundPallets = 0;
    var totalOutboundQty = 0;

    // 累加计算
    if (loadList.length) {
        loadList.forEach(function (load) {
            totalOutboundPower+=parseFloat(load.total_vol)
            totalOutboundPallets+=parseInt(load.pkgs)
            totalOutboundQty+=parseFloat(load.qty)
        })
    }

    // 更新运单信息
    $.queryService.createUpdate("tm_shipment")
        .eq("shipment_no", shipmentNo)
        .set("total_outbound_power", totalOutboundPower)
        .set("total_outbound_pallets", totalOutboundPallets)
        .set("total_outbound_qty", totalOutboundQty)
        .set("pod_number",podList)
        .update();
    var shipments = $.queryService.select("tm_shipment").eq("shipment_no",shipmentNo).findAll();
    if (shipments.size() > 0) {
        var ie_list=$.queryService.select("tm_ie_shipmentstatus").eq('shipment_no',shipmentNo).orderBy("insert_date", "DESC").findAll()
        var header=null
        if(ie_list.size()>0){
            header=ie_list[0]
        }
        var selectSignQtyAndPowerSql = "select bs2.shipment_no, bs.Bl_No, nvl(sum(ie.sign_qty), 0) as sign_qty, NVL(max(bs2.single_power), (SELECT MAX(LINE.POWER) FROM TRI_TM_SHIPMENT_LINE LINE left join tri_tm_shipment bs3 on bs3.shipment_no = line.shipment_no WHERE bs3.bl_no = BS.Bl_No)) as single_power from tri_tm_ie_shipmentstatus ie left join tri_tm_shipment bs on bs.shipment_no = ie.shipment_no left join tri_tm_shipment bs2 on bs2.bl_no = bs.bl_no and bs2.execute_bu = bs.execute_bu where ie.shipment_no = '"+ shipmentNo +"' group by bs2.shipment_no, bs.Bl_No, bs.single_power"
        var selectSignQtyAndPowerList = $.queryService.jdbcTemplate.queryForList(selectSignQtyAndPowerSql);
        if (selectSignQtyAndPowerList.length > 0) {
            shipments[0].total_sign_qty = selectSignQtyAndPowerList[0].sign_qty;
            if (common.isNullOrEmpty(selectSignQtyAndPowerList[0].sign_qty) || common.isNullOrEmpty(selectSignQtyAndPowerList[0].single_power) || selectSignQtyAndPowerList[0].sign_qty == 0 || selectSignQtyAndPowerList[0].single_power == 0) {
                shipments[0].total_sign_power = 0;
            }else {
                shipments[0].total_sign_power = selectSignQtyAndPowerList[0].sign_qty*selectSignQtyAndPowerList[0].single_power;
            }
        }
        if (shipments[0].customer_sign_time) {
            var customer_sign_time = new Date(shipments[0].customer_sign_time).getTime();
            if(common.isNullOrEmpty(header)){
                shipments[0].customer_sign_time = null
                shipments[0].pod_upload_time = null
            }else{
                var sign_time = new Date(header.sign_time).getTime();
                if (sign_time > customer_sign_time) {
                    logmsg("====更新了运单的签收时间")
                    shipments[0].customer_sign_time = header.sign_time;
                }
                shipments[0].pod_upload_time = common.now()
            }
            $.queryService.update("tm_shipment",shipments[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
            var settlements = $.queryService.select("tm_settlement").eq("shipment_no",shipmentNo).findAll();
            if(settlements.size()>0){
                settlements[0].customer_sign_time = common.isNullOrEmpty(header)?null:header.sign_time;
                settlements[0].pod_upload_time = common.isNullOrEmpty(header)?null:common.now()
                settlements[0].total_sign_qty = shipments[0].total_sign_qty
                settlements[0].total_sign_power = shipments[0].total_sign_power
                $.queryService.update("tm_settlement",settlements[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
            }
        }else {
            logmsg("====更新了运单的签收时间1")
            shipments[0].customer_sign_time = common.isNullOrEmpty(header)?null:header.sign_time;
            shipments[0].pod_upload_time = common.isNullOrEmpty(header)?null:common.now()
            $.queryService.update("tm_shipment",shipments[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
            var settlements = $.queryService.select("tm_settlement").eq("shipment_no",shipmentNo).findAll();
            if(settlements.size()>0){
                settlements[0].customer_sign_time = common.isNullOrEmpty(header)?null:header.sign_time;
                settlements[0].pod_upload_time = common.isNullOrEmpty(header)?null:common.now()
                settlements[0].total_sign_qty = shipments[0].total_sign_qty
                settlements[0].total_sign_power = shipments[0].total_sign_power
                $.queryService.update("tm_settlement",settlements[0],"customer_sign_time","pod_upload_time", "total_sign_qty", "total_sign_power");
            }
        }

    }
}


//海外pod_查看上传文件
actions.podLotLineViewPdf = function($,namespace, request, response) {
  var cookies = request.getRequest().getCookies()
  var csrf = ''
  for (var i = 0; i < cookies.length; i++) {
    if (cookies[i].getName() == 'XSRF-TOKEN') {
      csrf = cookies[i].getValue();
      break;
    }
  }
  logmsg("============csrf============" + csrf)

    var aux = request.body.aux;
    var rows = request.body.selectedRows;

    var logwireHost = common.get_preference($,'LogwireHost', '');
    var otmHost = common.get_preference($, "Phase5Host", "");

    logmsg("============rows============" + rows)
    logmsg("============aux============" + aux)

    if (rows.length <= 0) {
        // throw '出错，请刷新后重试'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
    }
    var image_group = rows[0].image_group;
    if (common.isNullOrEmptyNew(image_group)) {
        // throw '出错，请刷新后重试'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
    }

    var file_list = image_group.split('|');
    logmsg("============image_group============" + image_group)
    logmsg("============file_list============" + file_list)
    var url_list = common.arrayList();
    for (var i = 0; i < file_list.length; i++) {
        var url = 'https://otms.trinasolar.com/api/doc/get/' + file_list[i].split("=")[1];
        if (otmHost.indexOf('otms.trinasolar')<0) {
            url = logwireHost + '/api/doc/get/' + file_list[i].split("=")[1]
        }
        logmsg("============url=======1=====" + url);
        url = url + '?_csrf=' + csrf;
        logmsg("============url=======2=====" + url);

        var url_map = common.hashMap();
        url_map.put("url",url);
        url_list.add(url_map);
    }
    logmsg("============url_list============" + url_list);
    response.setCode('open')
    if (url_list.length ==1) {
        response.appendData(url_list[0])
    }else if (url_list.length > 1) {
        response.appendData(url_list)
        for (var i = 0; i < url_list.length-1; i++) {
            response.appendCode('open')
        }
    }
}
//海外pod-批量下载pod
actions.oversea_pod_batch_download = function($, namespace, request, response){
    var rows=request.body.selectedRows
    var pod_no_str=""
    rows.forEach(function (row){
        pod_no_str+=row.pod_no+"|"
    })
    pod_no_str=pod_no_str.substring(0, pod_no_str.length-1)
    logmsg("===回单列表"+pod_no_str)
    var total=pod_no_str.split("|").length
    for (var i = 0; i < total-1; i++) {
        pod_no_str=pod_no_str.replace("|", "$")
    }
    var url = "/handler/oversea_pod_batch_download?"+pod_no_str;
    response.code = "open";
    response.data = {
        url: url
    }
}

//海外pod_查看上传文件
actions.podLotLineBatchViewPdf = function($,namespace, request, response) {
  var cookies = request.getRequest().getCookies()
  var csrf = ''
  for (var i = 0; i < cookies.length; i++) {
    if (cookies[i].getName() == 'XSRF-TOKEN') {
      csrf = cookies[i].getValue();
      break;
    }
  }
  logmsg("============csrf============" + csrf)

    var aux = request.body.aux;
    var rows = request.body.selectedRows;

    var logwireHost = common.get_preference($,'LogwireHost', '');
    var otmHost = common.get_preference($, "Phase5Host", "");

    logmsg("============rows============" + rows)
    logmsg("============aux============" + aux)

    if (rows.length <= 0) {
        // throw '出错，请刷新后重试'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
    }

    var url_list = common.arrayList();
    for (var j = 0; j < rows.length; j++) {
      var image_group = rows[j].image_group;
      if (common.isNullOrEmptyNew(image_group)) {
        // throw '出错，请刷新后重试'
        throw ($.getProject().getMessageSourceAccessor().getMessage("response.pdf_view_verify"))
      }

      var file_list = image_group.split('|');
      logmsg("============image_group============" + image_group)
      logmsg("============file_list============" + file_list)
      for (var i = 0; i < file_list.length; i++) {
        var url = 'https://otms.trinasolar.com/api/doc/get/' + file_list[i].split("=")[1];
        if (otmHost.indexOf('otms.trinasolar')<0) {
          url = logwireHost + '/api/doc/get/' + file_list[i].split("=")[1]
        }
        logmsg("============url=======1=====" + url);
        url = url + '?_csrf=' + csrf;
        logmsg("============url=======2=====" + url);

        var url_map = common.hashMap();
        url_map.put("url",url);
        url_list.add(url_map);
      }
    }
    logmsg("============url_list============" + url_list);
    response.setCode('open')
    if (url_list.length ==1) {
        response.appendData(url_list[0])
    }else if (url_list.length > 1) {
        response.appendData(url_list)
        for (var i = 0; i < url_list.length-1; i++) {
            response.appendCode('open')
        }
    }
}

//定期邮件提醒海外POD上传但未提交
tasks.email_to_unsubmit_pod_lotline = function ($, taskContext, args) {
  logmsg("=========定期邮件提醒海外POD上传但未提交-开始=========")
  var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  logmsg("========otmHost=======" + otmHost)
  //1、查询数据
  var selectSql = "select t.lot_no, t.pod_no, t.pod_update_user, t.pod_update, a.user_xid, a.common_name, a.email, a.carrier, a.carrier_name, party.name from tri_tm_lw_pod_lotline t left join tri_user a on a.user_gid = t.pod_update_user left join tri_md_party party on party.id = a.carrier where t.pod_status = 'uploaded' and t.pod_update_user is not null and to_char(t.pod_update, 'yymmdd') > '250101'"
  var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
  //2、按上传人分组
  var mapByUploaderEmail = common.hashMap()
  var mapByCarrier = common.hashMap()
  for (var i = 0; i < selectData.length; i++) {
    if (!common.isNullOrEmpty(selectData[i].email)) {
      //2.1、按用户邮箱分组
      var userName = common.isNullOrEmpty(selectData[i].common_name) ? selectData[i].user_xid : selectData[i].common_name;
      if (!mapByUploaderEmail[userName]) {
        var list = common.arrayList()
        list.add(selectData[i])
        mapByUploaderEmail.put(userName, list);
      }else {
        mapByUploaderEmail.get(userName).add(selectData[i])
      }
    }else {
      if (!common.isNullOrEmpty(selectData[i].name) && !common.isNullOrEmpty(selectData[i].carrier)) {
        if (!mapByCarrier[selectData[i].name]) {
          var list = common.arrayList()
          list.add(selectData[i])
          mapByCarrier.put(selectData[i].name, list);
        }else {
          mapByCarrier.get(selectData[i].name).add(selectData[i])
        }
      }
    }
  }

  //3、分别发送邮件
  logmsg("=========mapByUploaderEmail=========" + mapByUploaderEmail);
  for (var key in mapByUploaderEmail) {
    var list = mapByUploaderEmail.get(key);
    var emailList = common.arrayList();//接收邮箱列表
    emailList.add(list[0].email)
    if (otmHost.indexOf('otms.trinasolar')<0) {
			emailList.clear()
      emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
		}

    if (emailList.length > 0) {
      var title = 'Daily Reminder: Please Submit Uploaded PODs'

      var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h5>Dear "+ key +",</h5>"
      content = content + "<h5>This is a friendly reminder regarding the POD documents you have uploaded.</h5>"
      // content = content + "<h5>"+ emailList +"</h5>"
      content = content + "<h5>We’ve noticed that some PODs have been uploaded but not yet submitted. This may happen due to missed actions or connection interruptions. However, unsubmitted PODs are not recognized by the system, which causes delays and affects operational efficiency.</h5>"
      content = content + "<h4>Action Required:</h4>"
      content = content + "<h5>Please log in to the system and ensure that any uploaded PODs are also submitted. Only after submission can the process continue without manual intervention.</h5>"
      content = content + "<h4>Below is the uploaded PODS list:</h4>"

      content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000'>Batch No.</th><th style='border:0.5px solid #000000'>Pod No.</th></tr>"
      for (var k = 0; k < list.length; k++) {
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td  style='border:0.5px solid #000000'>"+ list[k].lot_no +"</td><td  style='border:0.5px solid #000000'>"+ list[k].pod_no +"</td></tr>";
      }
      content = content + "</table>"
      content = content + "<h5>Thank you for your cooperation and support.</h5>"
      content = content + "<h5>Best regards,</h5>"
      content = content + "<h5>Trina Solar</h5>"
      content = content + "</body></html>"
      messageEmailService.send(title, content, emailList, null, "trina_solar_account");
    }
  }


  logmsg("=========mapByCarrier=========" + mapByCarrier);
  var emailMapByCarrier = common.hashMap();
  for (var key in mapByCarrier) {
    var list = mapByCarrier.get(key);
    var emailList = common.arrayList();//接收邮箱列表
    if (!emailMapByCarrier[list[0].carrier]) {
      var contactList = $.queryService.select("md_contact_query").eq("party_id", list[0].carrier).findAll();
      for (var l = 0; l < contactList.length; l++) {
        if (contactList[l].email == null || contactList[l].email == undefined || contactList[l].email == "") {
          null_flag = true;
        }else {
          var ser_address_list = contactList[l].email.toString().split(",");
          logmsg("=========ser_address_list=========" + ser_address_list);
          for (var m = 0; m < ser_address_list.length; m++) {
            emailList.add(ser_address_list[m]);
          }
        }
      }
    }
    if (otmHost.indexOf('otms.trinasolar')<0) {
      emailList.clear()
      emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
    }

    if (emailList.length > 0) {
      var title = 'Daily Reminder: Please Submit Uploaded PODs'

      var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h5>Dear "+ key +",</h5>"
      content = content + "<h5>This is a friendly reminder regarding the POD documents you have uploaded.</h5>"
      // content = content + "<h5>"+ emailList +"</h5>"
      content = content + "<h5>We’ve noticed that some PODs have been uploaded but not yet submitted. This may happen due to missed actions or connection interruptions. However, unsubmitted PODs are not recognized by the system, which causes delays and affects operational efficiency.</h5>"
      content = content + "<h4>Action Required:</h4>"
      content = content + "<h5>Please log in to the system and ensure that any uploaded PODs are also submitted. Only after submission can the process continue without manual intervention.</h5>"
      content = content + "<h4>Below is the uploaded PODS list:</h4>"

      content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000'>Batch No.</th><th style='border:0.5px solid #000000'>Pod No.</th></tr>"
      for (var k = 0; k < list.length; k++) {
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td  style='border:0.5px solid #000000'>"+ list[k].lot_no +"</td><td  style='border:0.5px solid #000000'>"+ list[k].pod_no +"</td></tr>";
      }
      content = content + "</table>"
      content = content + "<h5>Thank you for your cooperation and support.</h5>"
      content = content + "<h5>Best regards,</h5>"
      content = content + "<h5>Trina Solar</h5>"
      content = content + "</body></html>"
      messageEmailService.send(title, content, emailList, null, "trina_solar_account");
    }
  }
  logmsg("=========定期邮件提醒海外POD上传但未提交-结束=========")
}
//国内回单-删除功能
actions.tm_delete_order_pod = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var pod_id_list=common.arrayList()
    rows.forEach(function (item){
        pod_id_list.add(item.id)
    })
    var shipment_status=$.queryService.select("tm_ie_shipmentstatus").in("pod_no",pod_id_list).findAll()
    if(shipment_status.size()>0){
        //存在签收明细
        throw '勾选的数据存在签收数据,不能删除'
    }
    $.queryService.delete("tm_lw_pod").in("id",pod_id_list).execute();
    response.code = 'none';
    response.message = '删除成功';
}

//国内回单-承运商确认
actions.tm_order_pod_audit_approve = function($, namespace, request, response){
    var rows = request.body.selectedRows;
    var pod_id_list=common.arrayList()
    rows.forEach(function (item){
        pod_id_list.add(item.id)
    })
    $.queryService.createUpdate("tm_lw_pod").set("pod_status", "uploaded")
        .in("id",pod_id_list).update();
    response.message='确认成功'
}