function logmsg(msg) {
    common.getLogger("**********erp_pod_interface.js**********").info(msg);
}
//TMS-ERP-POD-NEW-TASK
tasks.tm_podData_to_erp_task = function($, taskContext, args) {
    var list = common.arrayList();
    var interface_log_map = common.hashMap();
    try {
        var datas = common.tm_get_podData_to_erp($, list);

        if (!common.isNullOrEmpty(datas)) {
            var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
            var result_json=adapterProtocolService.outputs(null,"podData_to_erp",datas);
            var json = common.tm_build_podData_to_erp_jsonObject($,datas)
            logmsg("============result_json===" + result_json);
            logmsg("=============json=======" + json);

            var result = JSON.parse(result_json)
            var bizcode = result.bizcode;
            var bizmsg = result.bizmsg;
            logmsg("============result===" + result);
            logmsg("=============bizcode=======" + bizcode);
            logmsg("============bizmsg===" + bizmsg);
            if(bizcode==10000 || bizcode=='10000'){
                //调用成功
                interface_log_map.put("interface_status","10");	//接口状态-正常

                // 处理成功数据，更新状态
                var inland_pod_gid = common.arrayList();
                // var oversea_pod_gid = common.arrayList();
                var blno_gid = common.arrayList();
                for (var i = 0; i < datas.length; i++) {
                    if (datas[i].types == '国内POD') {
                        inland_pod_gid.add(datas[i].pod_no);
                    }else if (datas[i].types == '海外POD') {
                        var update = $.queryService.createUpdate("tm_lw_pod_lotline").eq("pod_no",datas[i].pod_no).eq("so_line",datas[i].so_line)
                        if (common.isNullOrEmpty(datas[i].lot_no)) {
                            update.isNull("lot_no")
                        }else {
                            update.eq("lot_no",datas[i].lot_no)
                        }
                        update.set("pod_status","synchronized").update();
                    }else if (datas[i].types == '提单') {
                        blno_gid.add(datas[i].bl_no);
                    }else {
                        logmsg("========类型出错=======" + datas[i])
                    }
                }
                if (inland_pod_gid.length > 0) {
                    //更新国内POD状态
                    $.queryService.createUpdate("tm_lw_pod").in("pod_no",inland_pod_gid).set("erp_status","已提交").update();
                }
                if (blno_gid.length > 0) {
                    //更新提单
                    $.queryService.createUpdate("tm_order_base").in("bl_no",blno_gid).set("loading_upload_status","2").update();
                }
            }else{
                //调用失败
                interface_log_map.put("error_message",result.bizmsg);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }
            interface_log_map.put("interface_code","tmspodtoerpnew");	//接口代码
            interface_log_map.put("interface_name","POD接口");	//接口描述
            interface_log_map.put("interface_type","HTTP");	//接口类型
            interface_log_map.put("external_system","ERP");	//外部系统
            interface_log_map.put("interface_way","发起");	//接口方式
            interface_log_map.put("request_data",json);	//请求报文
            interface_log_map.put("response_data",result_json);	//响应报文
            $.queryService.insert("tm_interface_log",interface_log_map);
        }else {
            interface_log_map.put("error_message","无请求数据");	//异常信息
            interface_log_map.put("interface_status","10");	//接口状态-异常
            interface_log_map.put("interface_code","tmspodtoerpnew");	//接口代码
            interface_log_map.put("interface_name","POD接口");	//接口描述
            interface_log_map.put("interface_type","HTTP");	//接口类型
            interface_log_map.put("external_system","ERP");	//外部系统
            interface_log_map.put("interface_way","发起");	//接口方式
            interface_log_map.put("request_data","");	//请求报文
            interface_log_map.put("response_data","");	//响应报文
            $.queryService.insert("tm_interface_log",interface_log_map);
        }
    } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        interface_log_map.put("interface_code","tmspodtoerpnew");	//接口代码
        interface_log_map.put("interface_name","POD接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","ERP");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data","调用失败");	//请求报文
        interface_log_map.put("response_data","");	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    }
}
//TMS-ERP-POD-NEW-SELECT
common.tm_get_podData_to_erp = function($, list) {
    logmsg("======tm_get_podData_to_erp====开始==");
    var datas = common.arrayList();
    // 1、分别查询三套POD数据
    /*CREATE VIEW TMINLANDPODTOERPVIEW ("TYPES", "BL_NO", "POD_NO", "IMAGE_PATH", "SIGN_DATE", "SIGN_QTY", "INSERT_DATE", "INSERT_USER", "UPDATE_DATE", "UPDATE_USER", "DOMAIN_NAME", "LOT_NO", "ON_BOARD_DATE", "ATTRIBUTE1", "ATTRIBUTE2", "ATTRIBUTE3") AS
      SELECT '国内POD' as types,
             '' as bl_no,
             pod_no,
             to_char(image_path) image_path,
             sign_date,
             sign_qty,
             insert_date,
             insert_user,
             update_date,
             update_user,
             domain_name,
             '' as lot_no,
             '' as on_board_date,
             '' as attribute1,
             '' as attribute2,
             '' as attribute3
       FROM (select TLP.POD_NO,
        iess.image_address as image_path,
        iess.sign_time + 1/3 as sign_date,
        iess.sign_qty AS sign_qty,
        iess.insert_date + 1/3 AS insert_date,
        iess.insert_user AS insert_user,
        iess.update_date + 1/3 AS update_date,
        iess.update_user AS update_user,
        'DEFAULT' AS domain_name
   from tri_tm_lw_pod tlp
   left join tri_tm_ie_shipmentstatus iess
     on iess.pod_no = tlp.id
  WHERE iess.STATUS_CODE_GID IN ('TRINA.POD_APP', 'TRINA.POD_MANUAL')
  and iess.image_address IS NOT NULL
  and tlp.erp_status = '未提交'
  and tlp.pod_no like 'W%'
  and to_char(iess.insert_date,'yymmdd')>'230630'
  order by iess.insert_date desc) where rownum <= 100
;*/
    var inland_pod_sql = "SELECT * from TMINLANDPODTOERPVIEW";
    var inland_pod = $.queryService.jdbcTemplate.queryForList(inland_pod_sql);
    logmsg("=============inland_pod_sql============" + inland_pod_sql);
    logmsg("=============inland_pod============" + inland_pod);
    logmsg("=============inland_pod.length============" + inland_pod.length);
    inland_pod = splitImagePath(inland_pod);


    /*
    * CREATE VIEW TMBLPODTOERPVIEW ("TYPES", "BL_NO", "POD_NO", "IMAGE_PATH", "SIGN_DATE", "SIGN_QTY", "INSERT_DATE", "INSERT_USER", "UPDATE_DATE", "UPDATE_USER", "DOMAIN_NAME", "LOT_NO", "ON_BOARD_DATE", "ATTRIBUTE1", "ATTRIBUTE2", "ATTRIBUTE3") AS
    select '提单' as types,
              ob.bl_no bl_no,
              tlp.pod_no pod_no,
              to_char(ob.image_group) image_path,
              (MAX(ob.on_board_time) + 1/3) as sign_date,
              ob.delivery_number sign_qty,
              (MAX(ob.file_upload_time) + 1/3) as insert_date,
              MAX(ob.file_upload_user) insert_user,
              '' as update_date,
              '' as update_user,
              'DEFAULT' as domain_name,
              '' as lot_no,
              (MAX(ob.on_board_time) + 1/3) on_board_date,
              '' as attribute1,
              '' as attribute2,
              '' as attribute3
          from tri_tm_order_base ob
          left join tri_tm_shipment bs
           on bs.order_base_id = ob.id
          left join tri_tm_lw_pod tlp
           on tlp.shipment_no = bs.shipment_no
          where ob.loading_upload_status = '1'
            and tlp.pod_no like 'W%'
            and ob.bl_no is not null
            and tlp.pod_no is not null
          group by ob.bl_no,ob.image_group,ob.delivery_number,tlp.pod_no
*/
    var oversea_pod_sql = "SELECT * from TMBLPODTOERPVIEW";
    var oversea_pod = $.queryService.jdbcTemplate.queryForList(oversea_pod_sql);
    logmsg("=============oversea_pod_sql============" + oversea_pod_sql);
    logmsg("=============oversea_pod============" + oversea_pod);
    logmsg("=============oversea_pod.length============" + oversea_pod.length);
    oversea_pod = splitImagePath(oversea_pod);

    /*CREATE  VIEW TMOVERSEAPODTOERPVIEW ("TYPES", "BL_NO", "POD_NO", "SO_LINE", "IMAGE_PATH", "SIGN_DATE", "SIGN_QTY", "INSERT_DATE", "INSERT_USER", "UPDATE_DATE", "UPDATE_USER", "DOMAIN_NAME", "LOT_NO", "ON_BOARD_DATE", "ATTRIBUTE1", "ATTRIBUTE2", "ATTRIBUTE3") AS
     select '海外POD' types,
         '' bl_no,
         pod_no,
         so_line,
         to_char(image_group) image_path,
         (sign_date + 1/3) as sign_date,
         sign_qty sign_qty,
         (pod_update + 1/3) as insert_date,
         pod_update_user insert_user,
         '' as update_date,
         '' as update_user,
         'DEFAULT' as domain_name,
         lot_no  lot_no,
         '' as on_board_date,
         '' as attribute1,
         '' as attribute2,
         '' as attribute3
    from tri_tm_lw_pod_lotline
      where pod_no like 'W%'
      and pod_status = 'approved'
*/
    var pod_lotline_sql = "SELECT * from TMOVERSEAPODTOERPVIEW";
    var pod_lotline = $.queryService.jdbcTemplate.queryForList(pod_lotline_sql);
    logmsg("=============pod_lotline_sql============" + pod_lotline_sql);
    logmsg("=============pod_lotline============" + pod_lotline);
    logmsg("=============pod_lotline.length============" + pod_lotline.length);
    pod_lotline = splitImagePath(pod_lotline);

    datas.addAll(inland_pod);
    datas.addAll(oversea_pod);
    datas.addAll(pod_lotline);
    logmsg("======get_podData_to_erp======" + datas.length);
    if(datas!=null && datas.size()>0){
        return datas
    }else{
        return null
    }
}
//TMS-ERP-POD-NEW-BUILD
common.tm_build_podData_to_erp_jsonObject = function($,datas){
    logmsg("=======tm_build_podData_to_erp_jsonObject====开始===" + datas)
    logmsg("=======tm_build_podData_to_erp_jsonObject====datas.length===" + datas.length);
    var now = new Date();
    var nowDate = now.getFullYear() + '-' +common.getMonthToMon(now.getMonth())+ '-' +common.getDayToDayStr((now.getDate()).toString()) + ' ' +common.getDayToDayStr((now.getHours()).toString()) + ':' +common.getDayToDayStr((now.getMinutes()).toString()) + ':' +common.getDayToDayStr((now.getSeconds()).toString());
    logmsg("=======nowDate=======" + nowDate)
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var image_path = (common.isNullOrEmpty(data.image_path) ? '' : data.image_path.toString())
        var sign_date = common.isNullOrEmpty(data.sign_date) ? data.SIGN_DATE : data.sign_date
        var insert_date = common.isNullOrEmpty(data.insert_date) ? data.INSERT_DATE : data.insert_date
        var update_date = common.isNullOrEmpty(data.update_date) ? data.UPDATE_DATE : data.update_date
        var on_board_date = common.isNullOrEmpty(data.on_board_date) ? data.ON_BOARD_DATE : data.on_board_date
        var approved_time = common.isNullOrEmpty(data.attribute1) ? data.attribute1 : data.attribute1
        var c_map = common.hashMap(
            "type",data.types, //分类
            "biNo",common.isNullOrEmpty(data.bl_no) ? data.BL_NO : data.bl_no,
            "podNo",common.isNullOrEmpty(data.pod_no) ? data.POD_NO : data.pod_no,
            "oeLineId",common.isNullOrEmpty(data.so_line) ? data.SO_LINE : data.so_line,
            "imagePath",image_path,
            "signDate",common.isNullOrEmpty(sign_date) ? '' : common.getNewDayToDayStr(new Date(sign_date)),
            "signQty",common.isNullOrEmpty(data.sign_qty) ? data.SIGN_QTY : data.sign_qty,
            "insertDate",common.isNullOrEmpty(insert_date) ? '' : common.getNewDayToDayStr(new Date(insert_date)),
            "insertUser",common.isNullOrEmpty(data.insert_user) ? data.INSERT_USER : data.insert_user,
            "updateDate",common.isNullOrEmpty(update_date) ? '' : common.getNewDayToDayStr(new Date(update_date)),
            "updateUser",common.isNullOrEmpty(data.update_user) ? data.UPDATE_USER : data.update_user,
            "domainName",common.isNullOrEmpty(data.domain_name) ? data.DOMAIN_NAME : data.domain_name,
            "lotNo",common.isNullOrEmpty(data.lot_no) ? data.LOT_NO : data.lot_no,
            "onboardDate",common.isNullOrEmpty(on_board_date) ? '' : common.getNewDayToDayStr(new Date(on_board_date)),
            "attribute1",common.isNullOrEmpty(approved_time) ? '' : common.getNewDayToDayStr(new Date(approved_time)),
            "attribute2",common.isNullOrEmpty(data.attribute2) ? data.ATRIBUTE2 : data.attribute2,
            "attribute3",common.isNullOrEmpty(data.attribute3) ? data.ATRIBUTE3 : data.attribute3,
            "rowVersionNumber",1,
            "creationDate",nowDate,
            "createdBy",-1,
            "lastUpdatedBy",-1,
            "lastUpdateDate",nowDate
        )
        json_data.add(c_map)
    })
    var json_map = common.hashMap();
    json_map.put("optType","U");
    json_map.put("data",json_data);
    logmsg("====json_data=======" + json_data)
    var json = common.toJson(json_map)
    logmsg("====json=======" + json)
    return json;
}

// 多个文件，用|隔开
function splitImagePath(list) {
    for (var i = 0; i < list.length; i++) {
        var image_path = list[i].image_path;
        var files = image_path.split('|');
        var value = '';
        // 多个文件，则用|隔开
        for (var j = 0; j < files.length; j++) {
            // 对于每个文件字符串
            var parts = files[j].split('=');
            // 如果有多个部分，取最后一个；否则取整个字符串
            var currentValue = parts.length > 1 ? parts[parts.length - 1] : files[j];
            if (j == 0) {
                value = currentValue;
            } else {
                value = value + '|' + currentValue;
            }
        }
        list[i].image_path = value;
    }
    return list;
}

//pod驳回-new
httpHandlers.erpReturnPodTotms = function ($, httpRequest, httpResponse) {
    logmsg("==========erpReturnPodTotms====开始====")
    var map_gourp_by_user = common.hashMap(); //根据驳回人分组
    var map_gourp_by_types = common.hashMap();  //根据POD类型分组
    var list_by_pod = common.arrayList(); //国内POD
    var list_by_oversea = common.arrayList(); //海外POD
    var list_by_bl = common.arrayList();  //提单

    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    // bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list1==========" + json_list)
    json_list = common.tm_base64DecoderList(json_list);
    logmsg("=========json_list2==========" + json_list)

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //构造日志map
    var interface_log_map = common.hashMap();
    //定义校验变量
    var check_email=common.hashMap()

    var message = '';

    // 1、循环接口数据，按照驳回人、POD类型分组
    // for (var i = 0; i < rows.length; i++) {
    var count = 0;
    json_list.forEach(function(item){
        // header = JSON.parse(item)
        header = item
        // 1.1、声明
        logmsg("=========header.type======1====" + header.type)
        logmsg("=========header.blNo======1====" + header.blNo)
        logmsg("=========header.podNo======1====" + header.podNo)
        logmsg("=========header.lotNo======1====" + header.lotNo)
        logmsg("=========header.oeLineId======1====" + header.oeLineId)
        logmsg("=========header.backup1======1====" + header.backup1)
        logmsg("=========header.returnUser======1====" + header.returnUser)


        var types = header.type  //国内POD;海外POD;提单;
        var blno = header.blNo
        var podno = header.podNo
        var lotno = header.lotNo
        var soLine = header.oeLineId
        var reason = header.backup1
        var return_user = header.returnUser

        try {
            // 1.2、分别更新处理
            if (types == '国内POD') {
                if (common.isNullOrEmpty(podno)) {
                    throw 'podNo不能为空'
                }
                // 1.2.1、国内POD更新lw_pod表
                // a、查询回单表
                var shipment_gid_data = $.queryService.select("tm_lw_pod").eq("pod_no", podno).findAll("insert_user","update_user","shipment_no","image_group");
                if (shipment_gid_data.length > 0) {
                    var image_group = shipment_gid_data[0].image_group;
                    if (!common.isNullOrEmpty(image_group)) {
                        //自提无运单号
                        var shipment_no = common.isNullOrEmpty(shipment_gid_data[0].shipment_no) ? '' : shipment_gid_data[0].shipment_no;
                        var insert_user = (shipment_no == '' || common.isNullOrEmpty(shipment_no)) ? shipment_gid_data[0].update_user : shipment_gid_data[0].insert_user;
                        // b、无运单关联-获取回单表数据创建人的邮箱
                        if (shipment_no == '' || common.isNullOrEmpty(shipment_no)) {
                            if (!check_email.get(insert_user)) {
                                var email_data = $.queryService.select("user").eq("user_gid", insert_user).findAll()
                                if (email_data.length > 0) {
                                    check_email.put(insert_user,email_data[0].email);
                                } else {
                                    throw ("Master Data Error：Cannot find email address of the user:" + insert_user)
                                }
                            }
                        }
                        // 查询运单上的承运商及其邮箱
                        var email_serv = '';
                        if (!common.isNullOrEmpty(shipment_gid_data[0].shipment_no)) {
                            var shipment = $.queryService.select("tm_shipment").eq("shipment_no",shipment_gid_data[0].shipment_no).findAll("carrier","insert_user","carrier_id");
                            if (shipment.length > 0) {
                                // 查询运单创建人邮箱
                                insert_user = shipment[0].insert_user;
                                if (!check_email.get(insert_user)) {
                                    var email_data = $.queryService.select("user").eq("user_gid", insert_user).findAll()
                                    if (email_data.length > 0) {
                                        check_email.put(insert_user,email_data[0].email);
                                    } else {
                                        throw ("Master Data Error：Cannot find email address of the user:" + insert_user)
                                    }
                                }
                                // 查询供应商邮箱
                                if(!common.isNullOrEmpty(shipment[0].carrier)){
                                    if (!check_email.get(shipment[0].carrier)) {

                                        var servprov_email_list = $.queryService.select("md_contact_with_carrier").eq("party__id", shipment[0].carrier_id).findAll()
                                        if (servprov_email_list.length > 0 && !common.isNullOrEmpty(servprov_email_list[0].email)) {
                                            email_serv = servprov_email_list[0].email;
                                            check_email.put(shipment[0].shipment_no,servprov_email_list[0].email);
                                        }else {
                                            throw ("Master Data Error：Cannot find email address of the servprov:" + shipment[0].servprov_gid)
                                        }
                                    }else {
                                        email_serv = check_email.get(shipment[0].shipment_no);
                                    }
                                }
                            }else {
                                throw '根据回单号['+ podno +']关联的运单号查不到运单数据'
                            }
                        }
                        // c、更新回单表并记录发送邮件中间表
                        var email = check_email.get(insert_user);
                        if (email_serv != '') {
                            email = email + ',' + email_serv;
                        }
                        $.queryService.createUpdate("tm_lw_pod").eq("pod_no", podno)
                            .set("erp_status", "被驳回")
                            .set("return_user", return_user)
                            .set("reason", reason).update()
                        logmsg("=========================2:");
                        //插入新表，用来发邮件
                        var erptotms = common.hashMap();
                        erptotms.put("pod_type", types);
                        erptotms.put("pod_no", podno);
                        erptotms.put("shipment_no", shipment_no);
                        erptotms.put("return_user", return_user);
                        erptotms.put("backup1", reason);
                        erptotms.put("email", email);
                        $.queryService.insert("tm_erp_to_tms_temp", erptotms);
                        logmsg("=========================3:");
                    }else {
                        throw ("Cannot find POD files of then POD NO:" + podno);
                    }
                }else {
                    throw ("POD NO:" + podno + " cannot find")
                }
            }else if (types == '海外POD') {
                if (common.isNullOrEmpty(podno)) {
                    throw 'podNo不能为空'
                }
                if (common.isNullOrEmpty(lotno)) {
                    throw 'lotNo不能为空'
                }
                if (common.isNullOrEmpty(soLine)) {
                    throw 'oeLineId不能为空'
                }
                // 1.2.2、海外POD更新lw_pod_lotline表
                // a、查询海外POD表
                var shipment_gid_data = $.queryService.select("tm_lw_pod_lotline").eq("pod_no", podno).eq("lot_no", lotno).eq("so_line", soLine).findAll("pod_update_user","carrier","carrier_id","insert_user","image_group","approved_user");
                if (shipment_gid_data.length > 0) {
                    var image_group = shipment_gid_data[0].image_group;
                    if (!common.isNullOrEmpty(image_group)) {
                        var insert_user = shipment_gid_data[0].approved_user;
                        var carrier = shipment_gid_data[0].carrier_id;
                        // 获取海外POD表数据审核人的邮箱
                        if (!check_email.get(insert_user)) {
                            var email_data = $.queryService.select("user").eq("user_gid", insert_user).findAll()
                            if (email_data.length > 0) {
                                check_email.put(insert_user,email_data[0].email);
                            } else {
                                throw ("Master Data Error：Cannot find email address of the user:" + insert_user)
                            }
                        }
                        // b、获取海外POD表数据创建人/承运商的邮箱
                        var email_serv = '';
                        if (!common.isNullOrEmpty(carrier)) {
                            if (!check_email.get(carrier)) {
                                var servprov_email_list = $.queryService.select("md_contact_with_carrier").eq("party__id", carrier).findAll()
                                if (servprov_email_list.length > 0 && !common.isNullOrEmpty(servprov_email_list[0].email)) {
                                    email_serv = servprov_email_list[0].email;
                                    check_email.put(carrier,servprov_email_list[0].email);
                                }else {
                                    throw ("Master Data Error：Cannot find email address of the servprov:[" + carrier + "], Please contact the logistics reviewer ["+ insert_user +"] with the email address ["+ check_email.get(insert_user) +"]")
                                }
                            }else {
                                email_serv = check_email.get(carrier)
                            }
                        }
                        // c、更新海外POD表并记录发送邮件中间表
                        var email = check_email.get(insert_user);
                        if (email_serv != '') {
                            email = email + ',' + email_serv;
                        }
                        $.queryService.createUpdate("tm_lw_pod_lotline").eq("pod_no", podno).eq("lot_no", lotno)
                            .set("pod_status", "returned")
                            .set("return_user", return_user)
                            .set("reason", reason).update()
                        logmsg("=========================2:");
                        //插入新表，用来发邮件
                        var erptotms = common.hashMap();
                        erptotms.put("pod_type", types);
                        erptotms.put("pod_no", podno);
                        erptotms.put("lot_no", lotno);
                        erptotms.put("return_user", return_user);
                        erptotms.put("backup1", reason);
                        erptotms.put("email", email);
                        $.queryService.insert("tm_erp_to_tms_temp", erptotms);
                        logmsg("=========================3:");
                    }else {
                        throw ("Cannot find POD files of then POD NO:" + podno + ", LOT NO:"+ lotno);
                    }
                }else {
                    throw ("POD NO:" + podno + ", LOT NO:"+ lotno +" cannot find");
                }
            }else if (types == '提单') {
                if (common.isNullOrEmpty(podno)) {
                    throw 'podNo不能为空'
                }
                if (common.isNullOrEmpty(blno)) {
                    throw 'blNo不能为空'
                }
                // 1.2.3、提单更新OB
                // a、查询基础订单表
                var order_base_data = $.queryService.select("tm_order_base").eq("bl_no", blno).findAll("carrier","image_group","inco_term","sales_area","carrier_id");
                if (order_base_data.length > 0) {
                    var image_group = order_base_data[0].image_group
                    var inco_term = order_base_data[0].inco_term
                    var sales_area = order_base_data[0].sales_area
                    if (!common.isNullOrEmpty(image_group)) {
                        if (inco_term == 'FOB') {
                            // b、FOB提单发送给关务
                            var insert_user = '';
                            var basemodel_list = $.queryService.select("md_base_data").eq("query_type","SALES_AREA_TO_CUS_EMAIL").eq("sou1",sales_area).findAll();
                            if (basemodel_list.size() <= 0) {
                                throw '未查询到区域'+ sales_area +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
                            }else {
                                for (var m = 0; m < basemodel_list.length; m++) {
                                    if (m == 0) {
                                        insert_user = basemodel_list[m].des
                                    }else {
                                        insert_user = insert_user + ',' + basemodel_list[m].des
                                    }
                                }
                            }
                            // c、更新基础订单表并记录发送邮件中间表
                            $.queryService.createUpdate("tm_order_base").eq("bl_no", blno)
                                .set("loading_upload_status", "3")
                                .set("return_user", return_user)
                                .set("reason", reason).update()
                            logmsg("=========================2:");
                            // 插入新表，用来发邮件
                            var erptotms = common.hashMap();
                            erptotms.put("pod_type", types);
                            erptotms.put("pod_no", podno);
                            erptotms.put("lot_no", lotno);
                            erptotms.put("bl_no", blno);
                            erptotms.put("return_user", return_user);
                            erptotms.put("backup1", reason);
                            erptotms.put("email", insert_user);
                            $.queryService.insert("tm_erp_to_tms_temp", erptotms);
                            logmsg("=========================3:");
                        }else {
                            // b、获取基础订单表数据承运商邮箱
                            var insert_user = '';
                            if (common.isNullOrEmpty(order_base_data[0].carrier)) {
                                var servprov_email_list = $.queryService.select("md_contact_with_carrier").eq("party__id", order_base_data[0].carrier_id).findAll()
                                if (servprov_email_list.length > 0 && !common.isNullOrEmpty(servprov_email_list[0].email)) {
                                    insert_user = servprov_email_list[0].email;
                                }else {
                                    throw ("Master Data Error：Cannot find email address of the servprov:" + order_base_data[0].carrier)
                                }
                            }
                            // c、更新基础订单表并记录发送邮件中间表
                            $.queryService.createUpdate("tm_order_base").eq("bl_no", blno)
                                .set("loading_upload_status", "3")
                                .set("return_user", return_user)
                                .set("reason", reason).update()
                            logmsg("=========================2:");
                            // 插入新表，用来发邮件
                            // CIF条款增加提单邮箱收件人
                            logmsg("=============inco_term_gid============" + inco_term);
                            if (insert_user != '' && inco_term == 'CIF') {
                                insert_user = insert_user + ',yuxin.yan@trinasolar.com'
                            }
                            logmsg("=============insert_user============" + insert_user);
                            var erptotms = common.hashMap();
                            erptotms.put("pod_type", types);
                            erptotms.put("pod_no", podno);
                            erptotms.put("lot_no", lotno);
                            erptotms.put("bl_no", blno);
                            erptotms.put("return_user", return_user);
                            erptotms.put("backup1", reason);
                            erptotms.put("email", insert_user);
                            $.queryService.insert("tm_erp_to_tms_temp", erptotms);
                            logmsg("=========================3:" + erptotms);
                        }
                    }else {
                        throw '根据提单号'+ blno +'查询到的基础订单尚未上传提单文件'
                    }
                }else {
                    throw '根据提单号'+ blno +'查不到基础订单'
                }
            }else {
                throw '类型type'+types+'不合规'
            }
        } catch (e) {
            message = ((message == '') ? '' : (message + '\n\t')) + '第'+parseInt(count+1)+"条数据podNo["+podno+"]lotNo["+lotno+"]blNo["+blno+"]报错为:"+e+";"
        }
        count++;
    })

    var task = $.newTaskContext('tm_erppodtotmsinterface_task')
    logmsg("=========json_list=====2=====" + json_list)
    logmsg("=========json_list=====3=====" + common.toJson(json_list))
    var args=[]
    args[0]='解码前报文：\n\t'+bodyJson+'\n解码后报文：\n\t'+common.toJson(json_list)
    args[1]=message
    $.task(task, args)

    if(!common.isNullOrEmpty(message)){
        // throw message
        responseData.setCode("400");
        responseData.setMessageType("fail");
        responseData.setMessage(message);
    }else {
        responseData.setCode("200");
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    }
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.erpReturnPodTotms.user = 'DEFAULT.EDI'

//ERP驳回POD接口
tasks.tm_erppodtotmsinterface_task = function ($, taskContext, args) {
    var logwireHost = common.get_preference($,'LogwireHost', '')
    // 1、插入日志表
    var bodyJson=args[0]
    var message=args[1]
    var interface_log_map=common.hashMap()
    if (common.isNullOrEmpty(message)){
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        interface_log_map.put("error_message",message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","erpReturnPodTotms");	//接口代码
    interface_log_map.put("interface_name","ERP驳回POD接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","ERP");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",(common.isNullOrEmpty(message) ? "{code:'200',messageType:'success',message:'调用成功'}" : message));	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
    // 2、查询发送邮件中间表，并发送提醒邮件
    var erptotms_data = $.queryService.functionSelect("tm_erp_to_tms_temp").group("email", true).findAll()
    if (erptotms_data.size() > 0) {
        for (var i = 0; i < erptotms_data.size(); i++) {
            var email = erptotms_data[i].email
            logmsg("========erptotms_data[i]:=================" + erptotms_data[i]);
            if (!common.isNullOrEmpty(email)) {
                var erppod_data = $.queryService.select("tm_erp_to_tms_temp").eq("email", email).findAll()
                logmsg("========erppod_data:=================" + erppod_data);
                try {
                    // 2.1、构造发送邮件正文
                    if (erppod_data.length > 0) {
                        var inland_str = ''
                        var oversea_str = ''
                        var bl_str = ''
                        for (var j = 0; j < erppod_data.length; j++) {
                            if (erppod_data[j].pod_type == '国内POD') {
                                inland_str = inland_str + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>国内POD</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].pod_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'></td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'></td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].backup1 +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].return_user +"</td></tr>";
                                // inland_str = inland_str + '货单编号：['+ erppod_data[j].podno +']被'+ erppod_data[j].return_user +'驳回，原因：'+erppod_data[j].backup1+';\n\t';
                            }else if (erppod_data[j].pod_type == '海外POD') {
                                oversea_str = oversea_str + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>海外POD</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].pod_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].lot_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'></td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].backup1 +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].return_user +"</td></tr>";
                                // oversea_str = oversea_str + '货单编号：['+ erppod_data[j].podno +'], LotNo['+ erppod_data[j].lotno +']被'+ erppod_data[j].return_user +'驳回，原因：'+erppod_data[j].backup1+';\n\t';
                            }else if (erppod_data[j].pod_type == '提单') {
                                bl_str = bl_str + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>提单</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'></td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'></td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].bl_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].backup1 +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ erppod_data[j].return_user +"</td></tr>";
                                // bl_str = bl_str + '提单：['+ erppod_data[j].blno +']被'+ erppod_data[j].return_user +'驳回，原因：'+erppod_data[j].backup1+';\n\t';
                            }
                        }
                        // 标题、正文
                        var title="ERP驳回POD邮件提醒";
                        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
                            title = 'ERP驳回POD邮件提醒(测试请忽略)'
                        }
                        var content = "<h4>ERP驳回POD邮件提醒，具体信息如下：</h4><table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>类型</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>WMS出库单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>柜号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳回理由</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳回人</th></tr>"
                        if (inland_str != '') {
                            content = content + inland_str;
                        }
                        if (oversea_str != '') {
                            content = content + oversea_str;
                        }
                        if (bl_str != '') {
                            content = content + bl_str;
                        }
                        content = content + "</table>"
                        // 收件人
                        var emailList = email.toString().split(',');
                        var email_log_map=common.hashMap()
                        email_log_map.put("email_type","ERP驳回POD")
                        email_log_map.put("email_from","mail.trinasolar.com")
                        email_log_map.put("email_to",emailList.toString())
                        email_log_map.put("email_title",title)
                        email_log_map.put("email_text",content)
                        email_log_map.put("insert_user","DEFAULT.EDI")
                        $.queryService.insert("tm_email_log",email_log_map);
                        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
                            //测试环境
                            var email_list=common.arrayList()
                            email_list.add('dade.dong@greaconsulting.com')
                            messageEmailService.send(title, content,email_list, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
                        }else{
                            //生产
                            messageEmailService.send(title, content, emailList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
                        }

                    }
                } catch (e) {
                    var insert_list = common.arrayList();
                    for (var m = 0; m < erppod_data.length; m++) {
                        erppod_data[m].put("error_message",e)
                        insert_list.add(erppod_data[m])
                    }
                    $.queryService.batchInsert("erptotmsmodel_error", insert_list);
                }
            }
        }
    }
    //删除临时表
    //$.queryService.delete("tm_erp_to_tms_temp").isNotNull("id").execute()
    var sql="delete from tri_tm_erp_to_tms_temp";
    $.queryService.jdbcTemplate.execute(sql);

}

common.tm_base64DecoderList = function(json_list) {
    var MD5Utils = Java.type("tools.MD5Utils");
    var list = common.arrayList();
    json_list.forEach(function(item){
        header = JSON.parse(item)
        for (var key in header) {
            logmsg("=========key=====" + key);
            logmsg("=========header[key]=====" + header[key]);
            header[key] = MD5Utils.decoder(header[key]);
        }
        list.add(header);
    })
    logmsg("=========list=====" + list);
    return list;
}

/*对账完成数据推送erp接口*/
common.po_order_2_erp_request = function ($, datas) {
    logmsg("=======[po_order_2_erp_request]组装前的参数为=======" + datas)
    var json = common.hashMap()
    try {
        var requestBody=datas[0].Data
        json.put("agentNumber", requestBody.AGENT_NUMBER);
        json.put("comments", requestBody.COMMENTS);
        json.put("createDate", requestBody.CREATE_DATE);
        json.put("currencyCode", requestBody.CURRENCY_CODE);
        json.put("lineData", requestBody.Line_Data);
        json.put("orgId", parseInt(requestBody.ORG_ID));
        json.put("otmId", requestBody.OTM_ID);
        json.put("vendorId", parseInt(requestBody.VENDOR_ID));
        json.put("vendorSiteId", requestBody.VENDOR_SITE_ID);
        json.put("TAX_VAT", requestBody.TAX_VAT);
        json.put("ATTRIBUTE5", requestBody.ATTRIBUTE5);
        json.put("ATTRIBUTE10", requestBody.ATTRIBUTE10);
        json.put("TERMS_NAME", requestBody.TERMS_NAME);

    } catch (e) {
        logmsg("========报错为"+e)
    }
    logmsg("=======[po_order_2_erp_request]组装后参数为=======" + common.toJson(json))
    return common.toJson(json);
}
common.po_order_2_erp_response = function ($, resultData, map) {
    logmsg("=====po_order_2_erp_response===resultData==========" + resultData);
    logmsg("=====po_order_2_erp_response===输出===============" +  common.toJson(JSON.parse(map)));
    var interface_log_map = common.hashMap();
    var datas = JSON.parse(map).data
    if (JSON.parse(map).bizcode == 10000) {
        interface_log_map.put("interface_status", "S");	//接口状态-正常
    } else {
        //调用失败
        interface_log_map.put("error_message", JSON.parse(map).bizmsg);	//异常信息
        interface_log_map.put("interface_status", "E");	//接口状态-异常
    }
    interface_log_map.put("interface_code", "po_order_2_erp");	//接口代码
    interface_log_map.put("interface_name", "po数据到erp");	//接口描述
    interface_log_map.put("interface_type", "HTTP");	//接口类型
    interface_log_map.put("external_system", "ERP");	//外部系统
    interface_log_map.put("interface_way", "发起");	//接口方式
    interface_log_map.put("request_data", resultData);	//请求报文
    interface_log_map.put("response_data", map);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);

}