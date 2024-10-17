function logmsg(msg){
    common.getLogger("************change_shipping_schedule_email************").info(msg);
}
//给物流工作组和关务发邮件汇总
common.sendEmailToGuAndWorkGroupTotal = function($,rows,aux,image_code,push_cms,interface_flag,error_message,para_title,remark,change_map,dc_map){
    var otmHost = $.preferenceService.getString("OtmHost", null, null);
    // 1、构造excel数据
    var ob_gid_str = '';
    for (var i = 0; i < rows.length; i++) {
        if (i == 0) {
            ob_gid_str = "'" + rows[0].order_base_gid + "'";
        }else {
            ob_gid_str = ob_gid_str + ",'" + rows[i].order_base_gid + "'";
        }
    }

    var select_sql = "select ob.actual_sail_time,ob.opi_number,ob.booking_remark,ob.epc,ob.epo,ob.destination_port_free_date,ob.etd,ob.booking_no,ob.f_vsl_voy,ob.inspection_number,ob.eta,ob.etd,ob.m_vsl_voy,ob.bl_no,ob.servprov_gid,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,ob.f_eta as f_eta,ob.f_etd as f_etd,ob.f_atd as f_atd,portofd.location_xid as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.terminal_customer as terminal_customer,obl.order_base_line_xid as order_base_line_xid,obl.lot_no as lot_no,ob.ctr as ctr,obl.type as type,obl.power as power,obl.qty as qty,lsour.location_xid as location_xid,lsour.province_code as province_code,lsour.city as city,lsour.description as description,lsour.attribute2 as attribute2,lsour.attribute3 as attribute3,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_gid as dest_location_name,ob.early_pickup_date as early_pickup_date,ob.zx_user as zx_user,ob.require_etd as require_etd,ob.require_eta as require_eta from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid left join location lsour on obl.source_location_gid = lsour.location_gid where obl.scp_deleted!='Y' and ob.order_base_gid in ("+ ob_gid_str +") order by ob.order_base_gid";
    logmsg("============select_sql=============" + select_sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_sql);
    var log_work_group_list = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    if (data.size() <= 0) {
        throw '未查到基础订单数据，请刷新后重试'
    }else {
        for (var i = 0; i < data.length; i++) {
            log_work_group_list.add(data[i].region);
            work_group_list.add(data[i].log_work_group);
        }
    }
    var serv_attribute4=null
    var carrier_email_list=$.queryService.select("servprovQuery").eq("location_gid",data[0].servprov_gid).findAll("attribute4")
    if (carrier_email_list.length){
        serv_attribute4=carrier_email_list[0].attribute4
    }
    // 2、构造邮件
    // 2.1、标题
    var title="修改船期邮件提醒"+":"+rows[0].region;
    if (otmHost.indexOf('otm.trinasolar')<0) {
        title="修改船期邮件提醒(测试)"+":"+rows[0].region;
    }

    var check_map=common.hashMap()
    rows.forEach(function (item){
        item.put("change_messages",change_map.get("TRINA."+item.order_base_xid))
        var check_list = common.arrayList();
        if (!check_map[item.zx_user]) {
            //没有此类数据
            check_map[item.zx_user] =  $.queryService.select("choice").eq("category", "user_id").eq("value",item.zx_user).findAll();
        }
        check_list=check_map[item.zx_user]
        if (check_list.length){
            item.put("zx_user",check_list[0].label)
        }
        var dc_prople=dc_map.get("TRINA."+item.order_base_xid)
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
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>OPI NO.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱量</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船名航次</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船船名航次</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETD</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETA</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>起运港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船公司</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>实际开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计到港时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船实际开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱人员</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>装箱人员</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船期修改记录</th></tr>"
    for (var k = 0; k < rows.length; k++) {
        var line_list=$.queryService.select("order_base_line_query").eq("order_base_gid",rows[k].order_base_gid).findAll("ac_set","new_ac_set")
        if (line_list.length){
            rows[k].ac_set=line_list[0].ac_set
            rows[k].new_ac_set=line_list[0].new_ac_set
        }else{
            rows[k].ac_set=""
            rows[k].new_ac_set=""
        }
        rows[k].s_port=common.isNullOrEmpty(rows[k].port_of_load_location_gid)?"":rows[k].port_of_load_location_gid.replace("TRINA.","")
        rows[k].d_port=common.isNullOrEmpty(rows[k].port_of_dis_location_gid)?"":rows[k].port_of_dis_location_gid.replace("TRINA.","")
        rows[k].pi_number = _isNullOrEmpty(rows[k].pi_number) ? '' : rows[k].pi_number;
        rows[k].bl_no = _isNullOrEmpty(rows[k].bl_no) ? '' : rows[k].bl_no;
        rows[k].booking_no = _isNullOrEmpty(rows[k].booking_no) ? '' : rows[k].booking_no;
        rows[k].eta = _isNullOrEmpty(rows[k].eta) ? '' : common.formatDateTime(rows[k].eta, 'yyyy-MM-dd')
        rows[k].etd = _isNullOrEmpty(rows[k].etd) ? '' : common.formatDateTime(rows[k].etd, 'yyyy-MM-dd')
        rows[k].epo = _isNullOrEmpty(rows[k].epo) ? '' : common.formatDateTime(rows[k].epo, 'yyyy-MM-dd')
        rows[k].epc = _isNullOrEmpty(rows[k].epc) ? '' : common.formatDateTime(rows[k].epc, 'yyyy-MM-dd')
        rows[k].early_pickup_date = _isNullOrEmpty(rows[k].early_pickup_date) ? '' : common.formatDateTime(rows[k].early_pickup_date, 'yyyy-MM-dd')
        rows[k].require_etd = _isNullOrEmpty(rows[k].require_etd) ? '' : common.formatDateTime(rows[k].require_etd, 'yyyy-MM-dd')
        rows[k].require_eta = _isNullOrEmpty(rows[k].require_eta) ? '' : common.formatDateTime(rows[k].require_eta, 'yyyy-MM-dd')
        rows[k].event_date = common.formatDateTime(common.now(), 'yyyy-MM-dd')
        rows[k].actual_sail_time = _isNullOrEmpty(rows[k].actual_sail_time) ? '' : common.formatDateTime(rows[k].actual_sail_time, 'yyyy-MM-dd')
        rows[k].f_eta = _isNullOrEmpty(rows[k].f_eta) ? '' : common.formatDateTime(rows[k].f_eta, 'yyyy-MM-dd')
        rows[k].f_etd = _isNullOrEmpty(rows[k].f_etd) ? '' : common.formatDateTime(rows[k].f_etd, 'yyyy-MM-dd')
        rows[k].f_atd = _isNullOrEmpty(rows[k].f_atd) ? '' : common.formatDateTime(rows[k].f_atd, 'yyyy-MM-dd')
        rows[k].dc_user = _isNullOrEmpty(rows[k].dc_user) ? '' : rows[k].dc_user;
        rows[k].zx_user = _isNullOrEmpty(rows[k].zx_user) ? '' : rows[k].zx_user;
        rows[k].change_messages = _isNullOrEmpty(rows[k].change_messages) ? '' : rows[k].change_messages;
        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].region +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].opi_number +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].new_ac_set +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].bl_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].booking_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].ctr +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].m_vsl_voy +"</td> <td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_vsl_voy +"</td><td  style='border:0.5px solid #000000'>"+ rows[k].etd  +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].eta +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].s_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].d_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].inspection_number +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].early_pickup_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].actual_sail_time +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_etd +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_eta +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].f_atd +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].dc_user +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].zx_user +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ rows[k].change_messages +"</td></tr>";

    }
    content = content + "</table>"
    content = content + "<h5>谢谢！</h5></body></html>"
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    // if (!_isNullOrEmpty(serv_attribute4)) {
    //     var servprov_email_list = serv_attribute4.split(',');
    //     for (var m = 0; m < servprov_email_list.length; m++) {
    //         logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
    //         if (common.checkSpecialStr(servprov_email_list[m].toString())) {
    //             throw '承运商['+ servprov_xid +']维护的邮箱数据['+serv_attribute4+']存在特殊字符，请重新维护'
    //         }
    //         if (!common.isNullOrEmpty(servprov_email_list[m])){
    //             logmsg("===要添加承运商邮箱为"+servprov_email_list[m])
    //             emailList.add(servprov_email_list[m])
    //         }
    //     }
    //     //emailList.addAll(servprov_email_list);
    // }

    if (log_work_group_list.size() <= 0) {
        throw '未查询到销售区域，无法发送关务邮件，请检查基础订单销售区域数据是否完善'
    }else {
        logmsg("======log_work_group_list====" + log_work_group_list);
        var log_work_group_list1=common.arrayList()
        log_work_group_list.forEach(function (log_work_group) {
            log_work_group_list1.add(log_work_group)
        })
        var basemodel_list = $.queryService.select("basemodel").eq("query_type","SALES_AREA_TO_CUS_EMAIL").in("sou1",log_work_group_list1).findAll();
        if (basemodel_list.size() <= 0) {
            throw '未查询到区域'+ log_work_group_list1 +'对应的关务邮箱，请先维护[SALES_AREA_TO_CUS_EMAIL]基础数据'
        }else {
            for (var k = 0; k < basemodel_list.length; k++) {
                emailList.add(basemodel_list[k].des);
            }
        }
    }
    if (work_group_list.size() <= 0){
        throw '未查询到物流工作组，无法发送物流工作组邮件，请检查基础订单物流工作组数据是否完善'
    }else {
        var work_group_list1=common.arrayList()
        work_group_list.forEach(function (log_work_group) {
            work_group_list1.add(log_work_group)
        })
        var basemodel_list = $.queryService.select("basemodel").eq("query_type","WORK_GROUP").in("des",work_group_list1).findAll();
        var basemodel_id_list=common.arrayList()
        if (basemodel_list.length){
            basemodel_list.forEach(function (basemodel) {
                basemodel_id_list.add(basemodel.id)
            })
            var user_list=$.queryService.select("basemodel_line").in("basemodel_id",basemodel_id_list).findAll("gl_user_gid")
            if (user_list.length){
                var user_id_list=common.arrayList()
                user_list.forEach(function (user) {
                    user_id_list.add(user.gl_user_gid)
                })
                var user_email_list=$.queryService.select("basemodel").eq("query_type","user_email").in("sou1",user_id_list).findAll("des")
                if (user_email_list.length){
                    user_email_list.forEach(function (user_email) {
                        emailList.add(user_email.des)
                    })
                }
                logmsg("========物流工作组对应的邮件为"+common.toJson(user_email_list))
            }
        }
    }
    var workGroupList = $.queryService.select("basemodel").eq("query_type","WORK_GROUP_TO_LOG_EMAIL").in("sou1",work_group_list1).findAll();
    if (workGroupList.size() <= 0) {
        throw '未查询到区域'+ log_work_group_list1 +'对应的物流工作组邮箱，请先维护[WORK_GROUP_TO_LOG_EMAIL]基础数据'
    }else {
        for (var k = 0; k < workGroupList.length; k++) {
            emailList.add(workGroupList[k].des);
        }
        logmsg("workGroupList=========="+workGroupList);
    }
    logmsg("emailList=========="+emailList);
    //var check_map=common.hashMap()
    data.forEach(function (item){
        item.put("change_messages",change_map.get("TRINA."+item.order_base_xid))
        var check_list = common.arrayList();
        if (!check_map[item.zx_user]) {
            //没有此类数据
            check_map[item.zx_user] =  $.queryService.select("choice").eq("category", "user_id").eq("value",item.zx_user).findAll();
        }
        check_list=check_map[item.zx_user]
        if (check_list.length){
            item.put("zx_user",check_list[0].label)
        }
        var dc_prople=dc_map.get("TRINA."+item.order_base_xid)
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
    logmsg("组装后的data=========="+common.toJson(data));

    //获取附件
    var file_return2 = common.shipping_schedule_email_attachment($,data,ob_gid_str);
    var bytes=null
    var fileName=null
    if (!common.isNullOrEmpty(image_code)){
        // 获取 DocumentService 对象
        var documentService = $.documentService;
        // 获取 Docuemnt 对象，其中参数 code 为文件代码
        var doc = documentService.get(image_code);
        // 获取以二进制数组表示的文件内容
        bytes = doc.getBytes();
        fileName = doc.getFilename();
    }

    var fileName2 = ("修改船期")+".xls"
    if (!common.isNullOrEmpty(para_title)){
        fileName2 = para_title+".xls"
    }
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","修改船期邮件")
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("email_log",email_log_map);
    common.sendEmailWithoutFile2($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, bytes, fileName,file_return2,fileName2);
}

