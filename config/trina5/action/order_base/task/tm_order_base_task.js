function logmsg(msg) {
    common.getLogger("**********tm_order_base_task.js**********").info(msg);
}
common.emailMessage = Java.type("jodd.mail.EmailMessage")
var Collectors = Java.type("java.util.stream.Collectors");
common.email = Java.type("jodd.mail.Email")
var System = Java.type("java.lang.System");
//驳船etd超过三天还没有开船的需要邮件通知物流
tasks.f_etd_over_three_days_send_email = function ($, taskContext, args) {
    // 查询f_etd超过三天的基础订单没有开船时间
    var sql="SELECT order_base_no,bl_no,booking_no,log_work_group,f_etd,carrier_id from tri_tm_order_base where bl_type='驳船提单' and f_atd is null and f_etd < SYSDATE - 3 and f_etd > SYSDATE - 30 ";
    var datas = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("查询到的数据为"+common.toJson(datas))
    common.send_f_etd_over_three_email($,datas)
}
tasks.f_etd_over_three_days_send_email.transaction = true;//加入事务控制

//驳船etd超过三天还没有开船
common.send_f_etd_over_three_email=function ($,datas){
    //根据承运商分组
    var map = datas.stream().collect(Collectors.groupingBy(function (row) {
        return row.carrier_id==null?"":row.carrier_id
    }));
    map.forEach(function (key,list){
        var work_group_list = new java.util.HashSet();
        var carrier_list = new java.util.HashSet();
        list.forEach(function (data){
            work_group_list.add(data.log_work_group);
            carrier_list.add(data.carrier_id);
        })
        var title="驳船提单未及时维护驳船开船时间预警邮件";
        var email_list=common.arrayList()
        var work_group_list1=common.arrayList()
        work_group_list.forEach(function (log_work_group) {
            work_group_list1.add(log_work_group)
        })
        var work_group_emails = $.queryService.select("md_organization_with_user_query").isNull("user__expiration_time").in("working_group_sub_name",work_group_list1).findAll();
        if(work_group_emails.size()>0){
            work_group_emails.forEach(function (work_email){
                email_list.add(work_email.user__email);
            })
        }
        var carrier_id_list1=common.arrayList()
        carrier_list.forEach(function (carrier_id) {
            carrier_id_list1.add(carrier_id)
        })
        if(carrier_id_list1.size()>0){
            var contact_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").in("party__id",carrier_id_list1).findAll()
            if (contact_list.size()>0) {
                contact_list.forEach(function (contact){
                    email_list.add(contact.email)
                })
            }
        }
        logmsg("接收邮件地址为"+email_list)
        var emailFinalList = common.getFinalEmailList(email_list);
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>您好，你有以下订单未及时维护开船时间,请及时维护</h4>"
        content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse; background-color:#FFF9C4'><tr style='background:#FFF9C4;border-bottom:solid 1px #000000'><th style='background:#FFECB3;border:0.5px solid #000000'>基础订单号</th><th style='background:#FFECB3;border:0.5px solid #000000'>提单号</th><th style='background:#FFECB3;border:0.5px solid #000000'>订舱号</th><th style='background:#FFECB3;border:0.5px solid #000000'>F_ETD</th></tr>";
        for (var k = 0; k < list.length; k++) {
            list[k].f_etd = common.isNullOrEmpty(list[k].f_etd) ? '' : common.formatDateTime(common.parseDateTime(list[k].f_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td  style='border:0.5px solid #000000;text-align: center'>"+ list[k].order_base_no +"</td><td style='border:0.5px solid #000000;text-align: center'>"+ list[k].bl_no +"</td><td   style='border:0.5px solid #000000;text-align: center'>"+ list[k].booking_no +"</td><td   style='border:0.5px solid #000000;text-align: center'>"+ list[k].f_etd +"</td></tr>";
        }
        content = content + "</table>"
        content = content + "<h5>谢谢！</h5></body></html>"
        var logwireHost = common.get_preference($,'LogwireHost', '');
        //记录邮件发送日志
        var email_log_map=common.hashMap()
        email_log_map.put("email_type","驳船提单未及时维护驳船开船时间预警邮件")
        email_log_map.put("email_from","mail.trinasolar.com")
        email_log_map.put("email_to",emailFinalList)
        email_log_map.put("email_title",title)
        email_log_map.put("email_text",content)
        email_log_map.put("insert_user",$.userName)
        $.queryService.insert("tm_email_log",email_log_map);
        if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0 || common.isNullOrEmpty(logwireHost)) {
            //测试环境
            var email_list2=common.arrayList()
            email_list2.add('719603766@qq.com')
            title="驳船提单未及时维护驳船开船时间预警邮件(测试)";
            messageEmailService.send(title, content,email_list2, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }else{
            //生产
            messageEmailService.send(title, content, emailFinalList, null, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        }

    })

}