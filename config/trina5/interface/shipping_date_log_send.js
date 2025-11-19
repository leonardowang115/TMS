function logmsg(msg){
    common.getLogger("************shipping_date_log_send************").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Document = Java.type("logwire.web.service.document.Document");
//修改船期定时发送邮件
tasks.shipping_date_email = function($,taskContext, args){
    //查询修改船期修改记录
    var nowdate = $.now();
    var hour= nowdate.toString().substring(11,13);
    logmsg("===========hour========" + hour);
    var shipping_date_list=null
    if(hour>="13"){
        logmsg("-===超过一点了")
        var shipping_date_log_sql="select order_base_id,change_message from tri_tm_shipping_date_log where insert_date>=sysdate-5/24-1/3 and insert_date<=sysdate-1/3"
        logmsg("执行sql"+shipping_date_log_sql)

        shipping_date_list = $.queryService.jdbcTemplate.queryForList(shipping_date_log_sql);

    }else{
        logmsg("-===没有超过一点")
        var shipping_date_log_sql="select order_base_id,change_message from tri_tm_shipping_date_log where insert_date>=sysdate-19/24-1/3 and insert_date<=sysdate-1/3"
        logmsg("执行sql"+shipping_date_log_sql)

        shipping_date_list = $.queryService.jdbcTemplate.queryForList(shipping_date_log_sql);
    }

    logmsg("===========shipping_date========" + shipping_date_list);
    logmsg("===========shipping========" + shipping_date_list.size());

    if(shipping_date_list.size()>0){
        //将基础订单号进行分组
        var order_base_id_map = shipping_date_list.stream().collect(Collectors.groupingBy(function (shipping_date) {
            return shipping_date.order_base_id
        }));
        //遍历基础订单号
        var change_map=common.hashMap();
        var dc_map=common.hashMap();
        var ob_id_list = common.arrayList();
        order_base_id_map.forEach(function(key,list) {
            var change="" ;
            list.forEach(function (shipping) {
                change+=shipping.change_message+";"
            })
            change_map.put(key.toString(),change)
            var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",key).eq("bl_event_code","booking_commission").orderBy("insert_date", "DESC").findAll("insert_user")
            if (bl_event_list.length){
                dc_map.put(key.toString(),bl_event_list[0].insert_user)
            }else{
                dc_map.put(key.toString(),"")
            }
            ob_id_list.add(key)
        })
        logmsg("===========ob_id_list========" + ob_id_list);
        var ob_list = $.queryService.select("tm_order_base").eq("execute_bu","CMBU").in("id",ob_id_list).findAll()
        logmsg("===========ob__list========" + ob_list);
        //销售区域进行分组
        var region_map = ob_list.stream().collect(Collectors.groupingBy(function (ob_item) {
            return ob_item.region==null?"":ob_item.region
        }));
        region_map.forEach(function(key,list) {
            logmsg("===========区域为========" + key);
            logmsg("===========list========" + common.toJson(list));
            common.tmSendEmailToGuAndWorkGroupTotal($, list, null, null, list[0].push_cms, true, null, '修改船期',null,change_map,dc_map)

        })

    }

}

//给物流工作组和关务发邮件汇总
common.tmSendEmailToGuAndWorkGroupTotal = function($,rows,aux,image_code,push_cms,interface_flag,error_message,para_title,remark,change_map,dc_map){
    var logwireHost = common.get_preference($,'LogwireHost', '');
    // 1、构造excel数据
    var ob_id_str = '';
    for (var i = 0; i < rows.length; i++) {
        if (i == 0) {
            ob_id_str = "'" + rows[0].id + "'";
        }else {
            ob_id_str = ob_id_str + ",'" + rows[i].id + "'";
        }
    }

    var select_sql = "select ob.actual_sail_time,ob.opi_number,ob.booking_remark,ob.epc,ob.epo,ob.destination_port_free_date,ob.etd,ob.booking_no,ob.f_vsl_voy,ob.shipowner,ob.eta,ob.etd,ob.m_vsl_voy,ob.bl_no,ob.carrier,ob.port_of_source_location_name,ob.port_of_dest_location_name,ob.order_base_no as order_base_no,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term as inco_term,portofl.name as s_port,ob.f_eta as f_eta,ob.f_etd as f_etd,ob.f_atd as f_atd,portofd.name as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.terminal as terminal,obl.order_base_line_no as order_base_line_no,obl.lot_no as lot_no,ob.ctr as ctr,obl.product_code as product_code,obl.power as power,obl.qty as qty,lsour.name as location_name,lsour.province as province,lsour.city as city,lsour.description as description,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_name as dest_location_name,ob.early_pickup_date as early_pickup_date,ob.zx_user as zx_user,ob.require_etd as require_etd,ob.require_eta as require_eta,obl.source_contact_name,obl.source_contact_tel from tri_tm_order_base ob left join tri_tm_order_base_line obl on obl.order_base_id = ob.id left join tri_md_location portofl on ob.port_of_source_location_id = portofl.id left join tri_md_location portofd on portofd.id = ob.port_of_dest_location_id left join tri_md_location lsour on obl.source_location_id = lsour.id where obl.scp_deleted!='Y' and ob.id in ("+ ob_id_str +") order by ob.id";
    logmsg("============select_sql=============" + select_sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_sql);
    var region_hash_set = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    if (data.size() <= 0) {
        throw '未查到基础订单数据，请刷新后重试'
    }else {
        for (var i = 0; i < data.length; i++) {
            region_hash_set.add(data[i].region);
            work_group_list.add(data[i].log_work_group);
        }
    }

    // 2、构造邮件
    // 2.1、标题
    var title="修改船期邮件提醒"+":"+rows[0].region;
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0  || common.isNullOrEmpty(logwireHost)) {
        title="修改船期邮件提醒(测试)"+":"+rows[0].region;
    }

    var check_map=common.hashMap()
    rows.forEach(function (item){
        logmsg("=====change_map的值为"+common.toJson(change_map))
        logmsg("=====item的id为"+item.id)
        logmsg("=====取到的值2为"+change_map.get((item.id).toString()))
        item.put("change_messages",change_map.get((item.id).toString()))
        var check_list = common.arrayList();
        if (!check_map[item.zx_user]) {
            //没有此类数据
            check_map[item.zx_user] =  $.queryService.select("choice").eq("category", "user_id").eq("value",item.zx_user).findAll();
        }
        check_list=check_map[item.zx_user]
        if (check_list.length){
            item.put("zx_user",check_list[0].label)
        }
        var dc_prople=dc_map.get((item.id).toString())
        if (common.isNullOrEmpty(dc_prople)){
            item.put("dc_user","")
        }else{
            check_list = common.arrayList();
            if (!check_map[dc_prople]) {
                //没有此类数据
                check_map[dc_prople] =  $.queryService.select("choice").eq("category", "user_id").eq("value",dc_prople).findAll("label");
            }
            check_list=check_map[dc_prople]
            if (check_list.length){
                item.put("dc_user",check_list[0].label)
            }
        }
    })
    logmsg("组装后的rows=========="+common.toJson(rows));

    // 2.2、正文
    var content = "修改船期邮件提醒：\n\t"

    // content = content + cancel_reason + "\n\t"
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>OPI NO.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>HBL</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>AMS</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>进仓编号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱量</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船名航次</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船船名航次</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETD</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETA</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>起运港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船公司</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>实际开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计到港时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船实际开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱人员</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>装箱人员</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船期修改记录</th></tr>"
    for (var k = 0; k < rows.length; k++) {
        rows[k].pi_number = common.isNullOrEmpty(rows[k].pi_number) ? '' : rows[k].pi_number;
        rows[k].bl_no = common.isNullOrEmpty(rows[k].bl_no) ? '' : rows[k].bl_no;
        rows[k].booking_no = common.isNullOrEmpty(rows[k].booking_no) ? '' : rows[k].booking_no;
        rows[k].hbl = common.isNullOrEmpty(rows[k].hbl) ? '' : rows[k].hbl;
        rows[k].ams_no = common.isNullOrEmpty(rows[k].ams_no) ? '' : rows[k].ams_no;
        rows[k].entry_ship_no = common.isNullOrEmpty(rows[k].entry_ship_no) ? '' : rows[k].entry_ship_no;
        rows[k].eta = common.isNullOrEmpty(rows[k].eta) ? '' : common.formatDateTime(rows[k].eta, 'yyyy-MM-dd')
        rows[k].etd = common.isNullOrEmpty(rows[k].etd) ? '' : common.formatDateTime(rows[k].etd, 'yyyy-MM-dd')
        rows[k].epo = common.isNullOrEmpty(rows[k].epo) ? '' : common.formatDateTime(rows[k].epo, 'yyyy-MM-dd')
        rows[k].epc = common.isNullOrEmpty(rows[k].epc) ? '' : common.formatDateTime(rows[k].epc, 'yyyy-MM-dd')
        rows[k].early_pickup_date = common.isNullOrEmpty(rows[k].early_pickup_date) ? '' : common.formatDateTime(rows[k].early_pickup_date, 'yyyy-MM-dd')
        rows[k].require_etd = common.isNullOrEmpty(rows[k].require_etd) ? '' : common.formatDateTime(rows[k].require_etd, 'yyyy-MM-dd')
        rows[k].require_eta = common.isNullOrEmpty(rows[k].require_eta) ? '' : common.formatDateTime(rows[k].require_eta, 'yyyy-MM-dd')
        rows[k].event_date = common.formatDateTime(common.now(), 'yyyy-MM-dd')
        rows[k].actual_sail_time = common.isNullOrEmpty(rows[k].actual_sail_time) ? '' : common.formatDateTime(rows[k].actual_sail_time, 'yyyy-MM-dd')
        rows[k].f_eta = common.isNullOrEmpty(rows[k].f_eta) ? '' : common.formatDateTime(rows[k].f_eta, 'yyyy-MM-dd')
        rows[k].f_etd = common.isNullOrEmpty(rows[k].f_etd) ? '' : common.formatDateTime(rows[k].f_etd, 'yyyy-MM-dd')
        rows[k].f_atd = common.isNullOrEmpty(rows[k].f_atd) ? '' : common.formatDateTime(rows[k].f_atd, 'yyyy-MM-dd')
        rows[k].dc_user = common.isNullOrEmpty(rows[k].dc_user) ? '' : rows[k].dc_user;
        rows[k].zx_user = common.isNullOrEmpty(rows[k].zx_user) ? '' : rows[k].zx_user;
        rows[k].change_messages = common.isNullOrEmpty(rows[k].change_messages) ? '' : rows[k].change_messages;
        rows[k].s_port = common.isNullOrEmpty(rows[k].port_of_source_location_name) ? '' : rows[k].port_of_source_location_name;
        rows[k].d_port = common.isNullOrEmpty(rows[k].port_of_dest_location_name) ? '' : rows[k].port_of_dest_location_name;
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].region +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].opi_number +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].new_ac_set +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].bl_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].booking_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].hbl +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].ams_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].entry_ship_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].ctr +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].m_vsl_voy +"</td> <td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_vsl_voy +"</td><td  style='border:0.5px solid #000000'>"+ rows[k].etd  +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].eta +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].s_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].d_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].shipowner +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].early_pickup_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].actual_sail_time +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_etd +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_eta +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_atd +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].dc_user +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].zx_user +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].change_messages +"</td></tr>";
    }
    content = content + "</table>"
    content = content + "<h5>谢谢！</h5></body></html>"
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表

    /*区域所属关务邮箱*/
    if (region_hash_set.size() <= 0) {
        throw '未查询到所属区域，无法发送关务邮件，请检查基础订单区域数据是否完善'
    }else {
        logmsg("======region_group_list====" + region_hash_set);
        var region_group_list1=common.arrayList()
        region_hash_set.forEach(function (log_work_group) {
            region_group_list1.add(log_work_group)
        })
        var basemodel_list = $.queryService.select("md_base_data").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",region_group_list1).findAll();
        if (basemodel_list.size() <= 0) {
            throw '未查询到区域'+ region_group_list1 +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
        }else {
            for (var k = 0; k < basemodel_list.length; k++) {
                emailList.add(basemodel_list[k].des);
            }
        }
    }
    /*物流工作组邮箱查询*/
    if (work_group_list.size() <= 0){
        //throw '未查询到物流工作组，无法发送物流工作组邮件，请检查基础订单物流工作组数据是否完善'
    }else {
        var work_group_list1=common.arrayList()
        work_group_list.forEach(function (log_work_group) {
            work_group_list1.add(log_work_group)
        })
        var work_group_emails = $.queryService.select("md_organization_with_user_query").isNull("user__expiration_time").in("working_group_sub_name",work_group_list1).findAll();
        if(work_group_emails.size()>0){
            work_group_emails.forEach(function (work_email){
                emailList.add(work_email.user__email);
            })
        }
    }

    logmsg("emailList=========="+emailList);
    var emailFinalList = common.getFinalEmailList(emailList);


    //获取附件
    var file_return2 = common.tm_shipping_schedule_email_attachment($,data,ob_id_str);
    var file_list=common.arrayList()
    var document = new Document(file_return2.filename,file_return2.outstream.toByteArray(), "application/vnd.ms-excel");
    var code1 = $.documentService.save(document)
    file_list.add(code1)

    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","修改船期邮件")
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
        messageEmailService.send(title, content,email_list, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }else{
        //生产
        messageEmailService.send(title, content,emailFinalList, file_list, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
    }
}

