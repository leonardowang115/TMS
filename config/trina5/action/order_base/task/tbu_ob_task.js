function logmsg(msg) {
    common.getLogger("**********tbu_ob_task.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//根据图片url获取文件流
var Document = Java.type("logwire.web.service.document.Document");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");
//订舱委托未及时确认提醒--TBU国际
tasks.tbu_booking_not_confirmed_email = function ($, taskContext, args) {
    // 查询f_etd超过三天的基础订单没有开船时间
    var sql="SELECT ttob.ORDER_BASE_NO,ttob.CARRIER_ID,ttob.id,ttob.carrier FROM TRI_TM_ORDER_BASE ttob JOIN TRI_TM_BL_EVENT ttbe ON ttob.id=ttbe.ORDER_BASE_ID WHERE ttob.BOOKING_STATUS ='booking_commission' AND ttbe.bl_event_code='booking_commission' AND ttob.CARRIER_ID IS NOT NULL AND ttbe.INSERT_DATE >=SYSDATE -1";
    var datas = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("查询到的数据为"+common.toJson(datas))
    if(datas.size()>0){
        var map = datas.stream().collect(Collectors.groupingBy(function (row) {
            return row.carrier_id==null?"":row.carrier_id
        }));
        map.forEach(function (key,list){
            if(!common.isNullOrEmpty(key)){
                //承运商不为空
                //查到满足的基础订单
                var ob_id_str = '';
                for (var i = 0; i < list.length; i++) {
                    if (i == 0) {
                        ob_id_str = "'" + list[0].id + "'";
                    }else {
                        ob_id_str = ob_id_str + ",'" + list[i].id + "'";
                    }
                }
                var select_sql = "select ob.booking_file,ob.refer_email,ob.plan_arrange_date,ob.opi_number,ob.booking_remark,ob.booking_no as booking_no,ob.terminal_customer as head_terminal_customer,ob.bl_no as bl_no,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.order_base_no as order_base_no,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term as inco_term,portofl.name as s_port,portofd.name as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.order_base_line_no as order_base_line_no,obl.lot_no as lot_no,obl.ctr as ctr,obl.product_code as product_code,obl.power as power,obl.qty as qty,lsour.name as location_name,lsour.province as province,lsour.city as city,lsour.description as description,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_name as dest_location_name,ob.early_pickup_date as early_pickup_date,ob.f_etd as f_etd,obl.source_location_id from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id left join tri_md_location portofl on ob.port_of_source_location_id = portofl.id left join tri_md_location portofd on portofd.id = ob.port_of_dest_location_id left join tri_md_location lsour on obl.source_location_id = lsour.id where obl.scp_deleted!='Y' and  ob.id in ("+ ob_id_str +")"+"order by obl.gpi_no";
                logmsg("============select_sql=============" + select_sql)
                var data = $.queryService.jdbcTemplate.queryForList(select_sql);
                var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
                var title="订舱委托未及时确认提醒"
                if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
                    title="订舱委托未及时确认提醒(测试)"
                }
                var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
                content += "<h4>您有一个订舱委托未订舱确认，请及时操作：(详情见附件)</h4>"
                var contact_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",key).findAll()
                var emailList = common.arrayList();//接收邮箱列表
                if(contact_list.size()>0){
                    //承运商需要有联系人
                    contact_list.forEach(function (contact){
                        emailList.add(contact.email)
                    })
                }
                var emailFinalList = common.getFinalEmailList(emailList);
                var file_name="订舱委托("+list[0].carrier+").xls"
                var file_return = common.tmDesignateServprovCreateEmail($,data,ob_id_str,file_name);
                var file_list=common.arrayList()
                var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
                var code1 = $.documentService.save(document)
                file_list.add(code1)
                //记录邮件发送日志
                var email_log_map=common.hashMap()
                email_log_map.put("email_type","TBU订舱委托未及时确认提醒")
                email_log_map.put("email_from","mail.trinasolar.com")
                email_log_map.put("email_to",emailFinalList)
                email_log_map.put("email_title",title)
                email_log_map.put("email_text",content)
                email_log_map.put("insert_user",$.userName)
                $.queryService.insert("tm_email_log",email_log_map);
                if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
                    //测试环境
                    var email_list=common.arrayList()
                    email_list.add('719603766@qq.com')
                    email_list.add('dade.dong@logwirecloud.com')
                    messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
                }else{
                    //生产
                    messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
                }
            }

        })


    }

}
/*异常驳回到承运商邮件*/
common.reject_tm_carrier_email=function ($,rows){
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.insert_user==null?"":row.insert_user
    }));
    map.forEach(function (key,list){
        //按照异常创建人分组
            var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
            var title="异常管理驳回到承运商提醒"
            if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
                title="异常管理驳回到承运商提醒(测试)"
            }
            var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
            content += "<h4>您好！您有以下单据在审核中，被驳回，请及时处理(处理地址:https://otms.trinasolar.com/):</h4>"
            // 2.2、正文

            content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>异常代码</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号/托书号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>承运商简称</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的地</th></tr>"
            for (var k = 0; k < list.length; k++) {
                list[k].code = common.isNullOrEmpty(list[k].code) ? '' : list[k].code;
                list[k].bl_no = common.isNullOrEmpty(list[k].bl_no) ? '' : list[k].bl_no;
                list[k].shipment_no = common.isNullOrEmpty(list[k].shipment_no) ? '' : list[k].shipment_no;
                list[k].pi_no = common.isNullOrEmpty(list[k].pi_no) ? '' : list[k].pi_no;
                list[k].carrier_name = common.isNullOrEmpty(list[k].carrier_name) ? '' : list[k].carrier_name;
                list[k].dest_port_name = common.isNullOrEmpty(list[k].dest_port_name) ? '' : list[k].dest_port_name;
                content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].code +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].bl_no  +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].shipment_no  +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].pi_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].carrier_name +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].dest_port_name +"</td></tr>";
            }
            content = content + "</table>"
            content = content + "<h5>谢谢！</h5></body></html>"
            var contact_list= $.queryService.select("user").eq("user_gid",key).findAll("email")
            logmsg("===查到的邮件为"+common.toJson(contact_list))
            if(contact_list.size()>0){
                var emailList = common.arrayList();//接收邮箱列表
                contact_list.forEach(function (contact){
                    emailList.add(contact.email)
                })
            }
            var emailFinalList = common.getFinalEmailList(emailList);
            var file_name="驳回承运商单据("+list[0].carrier_name+").xls"
            var file_return = common.tmRejectToCarrierFiles($,list,file_name);
            var file_list=common.arrayList()
            var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
            var code1 = $.documentService.save(document)
            file_list.add(code1)
            //记录邮件发送日志
            var email_log_map=common.hashMap()
            email_log_map.put("email_type","异常管理驳回到承运商提醒")
            email_log_map.put("email_from","mail.trinasolar.com")
            email_log_map.put("email_to",emailFinalList)
            email_log_map.put("email_title",title)
            email_log_map.put("email_text",content)
            email_log_map.put("insert_user",$.userName)
            $.queryService.insert("tm_email_log",email_log_map);
            if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
                //测试环境
                var email_list=common.arrayList()
                email_list.add('719603766@qq.com')
                email_list.add('dade.dong@logwirecloud.com')
                messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
            }else{
                //生产
                messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
            }


    })


}


//运输任务未及时派车提醒--TBU国内
tasks.tbu_inland_shipment_not_pc_email= function ($, taskContext, args) {
    // 查询f_etd超过三天的基础订单没有开船时间
    var shipments = $.queryService.select('tm_zj_inland_shipment').and("TRUNC(tm_zj_inland_shipment.early_pickup_date) = TRUNC(SYSDATE)").findAll();
    logmsg("查询到的数据长度为"+shipments.length)
    var push_list=common.arrayList()
    if(shipments.size()>0){
        shipments.forEach(function (shipment){
            if(!common.isNullOrEmpty(shipment.carrier_id) && (common.isNullOrEmpty(shipment.driver_name) || common.isNullOrEmpty(shipment.truck_no))){
                push_list.add(shipment)
            }
        })
        if(push_list.size()>0){
            var map = push_list.stream().collect(Collectors.groupingBy(function (row) {
                return row.carrier_id==null?"":row.carrier_id
            }));
            map.forEach(function (key,list){
                if(!common.isNullOrEmpty(key)){
                    //承运商不为空
                    //查到满足的基础订单
                    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
                    var title="运输任务未及时派车提醒"
                    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
                        title="运输任务未及时派车提醒(测试)"
                    }
                    var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
                    content += "<h4>您有以下运输任务未维护司机、车辆信息，请及时操作:</h4>"

                    /*content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>送货单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>承运商简称</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>要求提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>始发地</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的地</th></tr>"
                    for (var k = 0; k < list.length; k++) {
                        list[k].shipment_no = common.isNullOrEmpty(list[k].shipment_no) ? '' : list[k].shipment_no;
                        list[k].srm_box_no = common.isNullOrEmpty(list[k].srm_box_no) ? '' : list[k].srm_box_no;
                        list[k].pi_no = common.isNullOrEmpty(list[k].pi_no) ? '' : list[k].pi_no;
                        list[k].carrier = common.isNullOrEmpty(list[k].carrier) ? '' : list[k].carrier;
                        list[k].early_pickup_date = common.isNullOrEmpty(list[k].early_pickup_date) ? '' : list[k].early_pickup_date.toString().substring(0,10);
                        list[k].source_location_name = common.isNullOrEmpty(list[k].source_location_name) ? '' : list[k].source_location_name;
                        list[k].dest_location_name = common.isNullOrEmpty(list[k].dest_location_name) ? '' : list[k].dest_location_name;
                        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].shipment_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].srm_box_no +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].pi_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].carrier  +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].early_pickup_date +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].source_location_name +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list[k].dest_location_name +"</td></tr>";
                    }*/
                    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'>" +
                        // 表头单元格增加 padding
                        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>运单号</th>" +
                        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>送货单号</th>" +
                        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>PI号</th>" +
                        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>承运商简称</th>" +
                        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>要求提货时间</th>" +
                        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>始发地</th>" +
                        "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>目的地</th></tr>";

                    for (var k = 0; k < list.length; k++) {
                        list[k].shipment_no = common.isNullOrEmpty(list[k].shipment_no) ? '' : list[k].shipment_no;
                        list[k].srm_box_no = common.isNullOrEmpty(list[k].srm_box_no) ? '' : list[k].srm_box_no;
                        list[k].pi_no = common.isNullOrEmpty(list[k].pi_no) ? '' : list[k].pi_no;
                        list[k].carrier = common.isNullOrEmpty(list[k].carrier) ? '' : list[k].carrier;
                        list[k].early_pickup_date = common.isNullOrEmpty(list[k].early_pickup_date) ? '' : list[k].early_pickup_date.toString().substring(0,10);
                        list[k].source_location_name = common.isNullOrEmpty(list[k].source_location_name) ? '' : list[k].source_location_name;
                        list[k].dest_location_name = common.isNullOrEmpty(list[k].dest_location_name) ? '' : list[k].dest_location_name;
                        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>" +
                            // 内容单元格同样增加 padding
                            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list[k].shipment_no +"</td>" +
                            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list[k].srm_box_no +"</td>" +
                            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list[k].pi_no +"</td>" +
                            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list[k].carrier  +"</td>" +
                            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list[k].early_pickup_date +"</td>" +
                            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list[k].source_location_name +"</td>" +
                            "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list[k].dest_location_name +"</td></tr>";
                    }
                    content = content + "</table>"
                    content = content + "<h5>谢谢！</h5></body></html>"
                    var contact_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",key).findAll()
                    var emailList = common.arrayList();//接收邮箱列表
                    if(contact_list.size()>0){
                        //承运商需要有联系人
                        contact_list.forEach(function (contact){
                            emailList.add(contact.email)
                        })
                    }
                    var emailFinalList = common.getFinalEmailList(emailList);
                    var file_list=common.arrayList()
                    //记录邮件发送日志
                    var email_log_map=common.hashMap()
                    email_log_map.put("email_type","TBU订舱委托未及时确认提醒")
                    email_log_map.put("email_from","mail.trinasolar.com")
                    email_log_map.put("email_to",emailFinalList)
                    email_log_map.put("email_title",title)
                    email_log_map.put("email_text",content)
                    email_log_map.put("insert_user",$.userName)
                    $.queryService.insert("tm_email_log",email_log_map);
                    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
                        //测试环境
                        var email_list=common.arrayList()
                        email_list.add('719603766@qq.com')
                        email_list.add('dade.dong@logwirecloud.com')
                        messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
                    }else{
                        //生产
                        messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
                    }
                }

            })
        }

    }
}

//签收单异常签收提醒-TBU国内
tasks.tbu_inland_shipment_abnormal_sign_email= function ($, taskContext, args) {
    // 查询未确认且
    var sql="SELECT\n" +
        "\ttts.SHIPMENT_NO ,\n" +
        "\ttts.project_code,\n" +
        "\ttts.PROJECT_NAME ,\n" +
        "\ttts.srm_box_no,\n" +
        "\ttts.INSERT_USER ,\n" +
        "\ttts.project_manager,\n" +
        "\ttc.label insert_user_common_name,\n" +
        "\ttc2.label project_manager_common_name,\n" +
        "\ttts.pod_upload_time,\n" +
        "\ttts.log_confirm_time,\n" +
        "\ttts.opr_confirm_time \n" +
        "FROM\n" +
        "\tTRI_TM_SHIPMENT tts\n" +
        "LEFT JOIN TRI_CHOICE tc ON tts.INSERT_USER =tc.value AND tc.category='user_id'\t\n" +
        "LEFT JOIN TRI_CHOICE tc2 ON tts.project_manager =tc2.value AND tc2.category='user_id'\n" +
        "WHERE\n" +
        "\tEXECUTE_BU = 'TBU'\n" +
        "\tAND order_type LIKE '国内%'\n" +
        "\tAND COMPLETE_STATUS = 'NEW'\n" +
        "\tAND pod_upload_time + 1 / 3<SYSDATE -2";
    var list = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("查询到的数据为"+common.toJson(list))
    if(list.size()>0){
        var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
        var title="签收单确认提醒"
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
            title="签收单确认提醒(测试)"
        }
        var user_gid_list=common.arrayList()
        var list1=common.arrayList()
        var list2=common.arrayList()
        var user_gid_set=new java.util.HashSet();
        var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
        content += "<h4>您有以下运单的签收单需要尽快审核，请及时操作，谢谢:</h4>"
        for (var i = 0; i < list.length; i++) {
            //需要发给项目经理的
            if(!common.isNullOrEmpty(list[i].project_manager) && common.isNullOrEmpty(list[i].opr_confirm_time)){
                list2.add(list[i])
            }
            //需要发给物流的
            if(common.isNullOrEmpty(list[i].log_confirm_time) || common.isNullOrEmpty(list[i].project_manager)){
                list1.add(list[i])
            }
        }
        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'>" +
            // 表头单元格增加 padding（左右留空白）
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>项目号</th>" +
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>项目名称</th>" +
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>运单号</th>" +
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>送货单号</th>" +
            "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>运单确认人</th></tr>";

        for (var k = 0; k < list1.length; k++) {
            list1[k].shipment_no = common.isNullOrEmpty(list1[k].shipment_no) ? '' : list1[k].shipment_no;
            list1[k].srm_box_no = common.isNullOrEmpty(list1[k].srm_box_no) ? '' : list1[k].srm_box_no;
            list1[k].project_code = common.isNullOrEmpty(list1[k].project_code) ? '' : list1[k].project_code;
            list1[k].PROJECT_NAME = common.isNullOrEmpty(list1[k].PROJECT_NAME) ? '' : list1[k].PROJECT_NAME;
            list1[k].insert_user_common_name = common.isNullOrEmpty(list1[k].insert_user_common_name) ? list1[k].INSERT_USER : list1[k].insert_user_common_name;
            list1[k].project_manager_common_name = common.isNullOrEmpty(list1[k].project_manager_common_name) ? list1[k].project_manager : list1[k].project_manager_common_name;
            user_gid_set.add(list1[k].INSERT_USER)
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>" +
                // 内容单元格增加 padding（左右留空白）
                "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list1[k].project_code +"</td>" +
                "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list1[k].PROJECT_NAME +"</td>" +
                "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list1[k].shipment_no  +"</td>" +
                "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list1[k].srm_box_no +"</td>" +
                "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list1[k].insert_user_common_name +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        var emailList = common.arrayList();//接收邮箱列表
        if(user_gid_set.size()>0){
            user_gid_set.forEach(function (user_gid){
                user_gid_list.add(user_gid)
            })
            var user_num=$.queryService.select("user").in("user_gid", user_gid_list).findAll("email");
            if(user_num.size()>0){
                user_num.forEach(function (user){
                    emailList.add(user.email)
                })
            }
        }
        var emailFinalList = common.getFinalEmailList(emailList);
        var file_list=common.arrayList()
        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","签收单确认提醒")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailFinalList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list=common.arrayList()
            email_list.add('719603766@qq.com')
            email_list.add('dade.dong@logwirecloud.com')
            messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }
        if(list2.size()>0){
            user_gid_set.clear()
            var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
            content += "<h4>您有以下运单的签收单需要尽快审核，请及时操作，谢谢:</h4>"
            content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'>" +
                // 表头添加 padding，字段名不变
                "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>项目号</th>" +
                "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>项目名称</th>" +
                "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>运单号</th>" +
                "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>送货单号</th>" +
                "<th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;' bgcolor='#FFFF00'>运单确认人</th></tr>";

            // 给项目经理发的
            for (var k = 0; k < list2.length; k++) {
                list2[k].shipment_no = common.isNullOrEmpty(list2[k].shipment_no) ? '' : list2[k].shipment_no;
                list2[k].srm_box_no = common.isNullOrEmpty(list2[k].srm_box_no) ? '' : list2[k].srm_box_no;
                list2[k].project_code = common.isNullOrEmpty(list2[k].project_code) ? '' : list2[k].project_code;
                list2[k].PROJECT_NAME = common.isNullOrEmpty(list2[k].PROJECT_NAME) ? '' : list2[k].PROJECT_NAME;
                list2[k].project_manager_common_name = common.isNullOrEmpty(list2[k].project_manager_common_name) ? list2[k].project_manager : list2[k].project_manager_common_name;
                user_gid_set.add(list2[k].project_manager)
                content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>" +
                    // 内容单元格添加 padding，字段绑定不变
                    "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list2[k].project_code +"</td>" +
                    "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list2[k].PROJECT_NAME +"</td>" +
                    "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list2[k].shipment_no  +"</td>" +
                    "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list2[k].srm_box_no +"</td>" +
                    "<td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;padding: 6px 12px;'>"+ list2[k].project_manager_common_name +"</td></tr>";
            }
            content = content + "</table>"
            content = content + "<h5>谢谢！</h5></body></html>"
            emailList = common.arrayList();//接收邮箱列表
            if(user_gid_set.size()>0){
                user_gid_set.forEach(function (user_gid){
                    user_gid_list.add(user_gid)
                })
                var user_num=$.queryService.select("user").in("user_gid", user_gid_list).findAll("email");
                if(user_num.size()>0){
                    user_num.forEach(function (user){
                        emailList.add(user.email)
                    })
                }
            }
            emailFinalList = common.getFinalEmailList(emailList);
            file_list=common.arrayList()
            //记录邮件发送日志
            email_log_map=common.hashMap()
            email_log_map.put("email_type","签收单确认提醒")
            email_log_map.put("email_from","mail.trinasolar.com")
            email_log_map.put("email_to",emailFinalList)
            email_log_map.put("email_title",title)
            email_log_map.put("email_text",content)
            email_log_map.put("insert_user",$.userName)
            $.queryService.insert("tm_email_log",email_log_map);
            if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
                //测试环境
                var email_list=common.arrayList()
                email_list.add('719603766@qq.com')
                email_list.add('dade.dong@logwirecloud.com')
                messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
            }else{
                //生产
                messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
            }
        }
    }
}