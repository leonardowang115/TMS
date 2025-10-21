function logmsg(msg) {
    common.getLogger("**********tbu_shipment_task.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//根据图片url获取文件流
var Document = Java.type("logwire.web.service.document.Document");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");

//TBU运单开船到达目的港后邮件提醒
tasks.tbu_shipment_eta_etd_email = function ($, taskContext, args) {
    // 查询
    var sql="SELECT\n" +
        "    max(sales_area) sales_area,\n" +
        "    max(customer_name) customer_name,\n" +
        "    max(PROJECT_CODE) PROJECT_CODE,\n" +
        "    max(project_name) project_name,\n" +
        "    max(INCO_TERM) INCO_TERM,\n" +
        "    max(sub_pi) sub_pi,\n" +
        "    max(PORT_OF_SOURCE_LOCATION_NAME) PORT_OF_SOURCE_LOCATION_NAME,\n" +
        "    max(PORT_OF_DEST_LOCATION_NAME) PORT_OF_DEST_LOCATION_NAME,\n" +
        "    max(route) route,\n" +
        "    EQUIPMENT,\n" +
        "    count(1) qty,\n" +
        "    bl_no,\n" +
        "    max(carrier) carrier,\n" +
        "    TO_CHAR(max(m_etd + 1/3), 'YYYY-MM-DD') AS m_etd,   -- 格式化 ETD\n" +
        "    TO_CHAR(max(m_atd + 1/3), 'YYYY-MM-DD') AS m_atd,   -- 格式化 ATD\n" +
        "    TO_CHAR(max(first_eta + 1/3), 'YYYY-MM-DD') AS first_eta, -- 格式化 First ETA\n" +
        "    TO_CHAR(max(m_eta + 1/3), 'YYYY-MM-DD') AS m_eta,   -- 格式化 ETA\n" +
        "    max(free_days) destination_port_free_date,\n" +
        "    max(shipment_no) shipment_no,\n" +
        "    -- 计算天数差（忽略时间部分，只算日期差）\n" +
        "    TRUNC(max(m_atd)) - TRUNC(max(m_etd)) AS day_difference,\n" +
        "    -- 根据天数差标记颜色\n" +
        "    CASE \n" +
        "        WHEN TRUNC(max(m_atd)) - TRUNC(max(m_etd)) <= 7 THEN '黄色'\n" +
        "        WHEN TRUNC(max(m_atd)) - TRUNC(max(m_etd)) > 7 THEN '红色'\n" +
        "    END AS color_indicator\n" +
        "FROM tri_tm_shipment\n" +
        "WHERE\n" +
        "    m_etd IS NOT NULL\n" +
        "    AND m_atd IS NOT NULL\n" +
        "    AND EXECUTE_BU = 'TBU'\n" +
        "    AND SHIPMENT_TYPE IN ('3','5','6','7')\n" +
        "    AND CURRENT_NODE = 'vessel_departure'\n" +
        "GROUP BY BL_NO,equipment";
    var datas = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("开船节点查询到的数据为"+common.toJson(datas))

    var sql2="SELECT\n" +
        "    max(sales_area) sales_area,\n" +
        "    max(customer_name) customer_name,\n" +
        "    max(PROJECT_CODE) PROJECT_CODE,\n" +
        "    max(project_name) project_name,\n" +
        "    max(INCO_TERM) INCO_TERM,\n" +
        "    max(sub_pi) sub_pi,\n" +
        "    max(PORT_OF_SOURCE_LOCATION_NAME) PORT_OF_SOURCE_LOCATION_NAME,\n" +
        "    max(PORT_OF_DEST_LOCATION_NAME) PORT_OF_DEST_LOCATION_NAME,\n" +
        "    max(route) route,\n" +
        "    EQUIPMENT,\n" +
        "    count(1) qty,\n" +
        "    bl_no,\n" +
        "    max(carrier) carrier,\n" +
        "    TO_CHAR(max(m_etd + 1/3), 'YYYY-MM-DD') AS m_etd,   -- 格式化 ETD\n" +
        "    TO_CHAR(max(m_atd + 1/3), 'YYYY-MM-DD') AS m_atd,   -- 格式化 ATD\n" +
        "    TO_CHAR(max(first_eta + 1/3), 'YYYY-MM-DD') AS first_eta, -- 格式化 First ETA\n" +
        "    TO_CHAR(max(m_eta + 1/3), 'YYYY-MM-DD') AS m_eta,   -- 格式化 ETA\n" +
        "    max(free_days) destination_port_free_date,\n" +
        "    max(shipment_no) shipment_no,\n" +
        "    -- 计算天数差（忽略时间部分，只算日期差）\n" +
        "    ABS(TRUNC(max(first_eta)) - TRUNC(max(m_eta))) AS day_difference,\n" +
        "    -- 根据天数差标记颜色\n" +
        "    CASE \n" +
        "        WHEN ABS(TRUNC(max(first_eta)) - TRUNC(max(m_eta))) <= 7 THEN '黄色'\n" +
        "        WHEN ABS(TRUNC(max(first_eta)) - TRUNC(max(m_eta))) > 7 THEN '红色'\n" +
        "    END AS color_indicator\n" +
        "\n" +
        "FROM\n" +
        "    tri_tm_shipment\n" +
        "WHERE\n" +
        "    FIRST_ETA IS NOT NULL\n" +
        "    AND m_eta IS NOT NULL\n" +
        " AND EXECUTE_BU ='TBU'\n" +
        "    AND SHIPMENT_TYPE IN ('3','5','6','7')\n" +
        "    AND CURRENT_NODE in ('vessel_arrival','vessel_departure')\n" +
        "GROUP BY BL_NO,EQUIPMENT \n" +
        "HAVING ABS(TRUNC(max(first_eta)) - TRUNC(max(m_eta))) > 0";
    var datas2 = $.queryService.jdbcTemplate.queryForList(sql2);
    logmsg("到达目的港节点查询到的数据为"+common.toJson(datas2))
    if(datas2.size()>0){
        datas.addAll(datas2)
    }


    var sql3="SELECT\n" +
        "    sales_area sales_area,\n" +
        "    customer_name customer_name,\n" +
        "    PROJECT_CODE PROJECT_CODE,\n" +
        "    project_name project_name,\n" +
        "    INCO_TERM INCO_TERM,\n" +
        "    sub_pi sub_pi,\n" +
        "    PORT_OF_SOURCE_LOCATION_NAME PORT_OF_SOURCE_LOCATION_NAME,\n" +
        "    PORT_OF_DEST_LOCATION_NAME PORT_OF_DEST_LOCATION_NAME,\n" +
        "    route route,\n" +
        "    EQUIPMENT EQUIPMENT,\n" +
        "    1 qty,\n" +
        "    bl_no,\n" +
        "    carrier carrier,\n" +
        "    srm_box_no,\n" +
        "    container_no,\n" +
        "    SEAL_NO ,\n" +
        "    TO_CHAR(m_etd + 1/3, 'YYYY-MM-DD') AS m_etd,   -- 格式化 ETD\n" +
        "    TO_CHAR(m_atd + 1/3, 'YYYY-MM-DD') AS m_atd,   -- 格式化 ATD\n" +
        "    TO_CHAR(first_eta + 1/3, 'YYYY-MM-DD') AS first_eta, -- 格式化 First ETA\n" +
        "    TO_CHAR(m_eta + 1/3, 'YYYY-MM-DD') AS m_eta,   -- 格式化 ETA\n" +
        "    free_days destination_port_free_date,\n" +
        "    TO_CHAR(destination_pickup_time + 1/3, 'YYYY-MM-DD') AS destination_pickup_time,  --提重箱时间\n" +
        "    TO_CHAR(empty_container_finish_time + 1/3, 'YYYY-MM-DD') AS empty_container_finish_time,  --提空箱时间\n" +
        "    shipment_no shipment_no,\n" +
        "    -- 计算天数差（忽略时间部分，只算日期差）\n" +
        "   ABS(TRUNC(destination_pickup_time) - TRUNC(m_eta)) AS day_difference,\n" +
        "    -- 根据天数差标记颜色\n" +
        "    CASE \n" +
        "        WHEN ABS(TRUNC(destination_pickup_time) - TRUNC(m_eta)) <= 5 THEN '黄色'\n" +
        "        WHEN ABS(TRUNC(destination_pickup_time) - TRUNC(m_eta)) > 14 THEN '红色'\n" +
        "    END AS color_indicator\n" +
        "FROM\n" +
        "    tri_tm_shipment\n" +
        "WHERE\n" +
        "    destination_pickup_time IS NOT NULL\n" +
        "    AND m_eta IS NOT NULL\n" +
        " AND EXECUTE_BU ='TBU'\n" +
        "    AND SHIPMENT_TYPE IN ('3','5','6','7')\n" +
        "    AND CURRENT_NODE ='out_gate'\n" +
        "and ABS(TRUNC(destination_pickup_time) - TRUNC(m_eta)) > 0";
    var datas3 = $.queryService.jdbcTemplate.queryForList(sql3);
    logmsg("提重箱节点查询到的数据为"+common.toJson(datas3))


    var sql4="SELECT\n" +
        "    sales_area sales_area,\n" +
        "    customer_name customer_name,\n" +
        "    PROJECT_CODE PROJECT_CODE,\n" +
        "    project_name project_name,\n" +
        "    INCO_TERM INCO_TERM,\n" +
        "    sub_pi sub_pi,\n" +
        "    PORT_OF_SOURCE_LOCATION_NAME PORT_OF_SOURCE_LOCATION_NAME,\n" +
        "    PORT_OF_DEST_LOCATION_NAME PORT_OF_DEST_LOCATION_NAME,\n" +
        "    route route,\n" +
        "    EQUIPMENT EQUIPMENT,\n" +
        "    qty qty,\n" +
        "    bl_no,\n" +
        "    carrier carrier,\n" +
        "    srm_box_no,\n" +
        "    container_no,\n" +
        "    SEAL_NO ,\n" +
        "    TO_CHAR(m_etd + 1/3, 'YYYY-MM-DD') AS m_etd,\n" +
        "    TO_CHAR(m_atd + 1/3, 'YYYY-MM-DD') AS m_atd,\n" +
        "    TO_CHAR(first_eta + 1/3, 'YYYY-MM-DD') AS first_eta,\n" +
        "    TO_CHAR(m_eta + 1/3, 'YYYY-MM-DD') AS m_eta,\n" +
        "    destination_port_free_date destination_port_free_date,\n" +
        "    TO_CHAR(destination_pickup_time + 1/3, 'YYYY-MM-DD') AS destination_pickup_time,\n" +
        "    TO_CHAR(back_empty_box_time + 1/3, 'YYYY-MM-DD') AS empty_container_finish_time,\n" +
        "    shipment_no shipment_no,\n" +
        "    ABS(TRUNC(back_empty_box_time) - TRUNC(m_eta)) AS day_difference,\n" +
        "    CASE \n" +
        "        WHEN ABS(TRUNC(back_empty_box_time) - TRUNC(m_eta)) <= 14 THEN '黄色'\n" +
        "        WHEN ABS(TRUNC(back_empty_box_time) - TRUNC(m_eta)) > 21 THEN '红色'\n" +
        "    END AS color_indicator\n" +
        "FROM\n" +
        "    tri_tm_shipment t1\n" +
        "WHERE\n" +
        "    back_empty_box_time IS NOT NULL\n" +
        "    AND m_eta IS NOT NULL\n" +
        "    AND EXECUTE_BU = 'TBU'\n" +
        "    AND SHIPMENT_TYPE IN ('3','5','6','7')\n" +
        "    AND CURRENT_NODE in ('empty_committed','out_gate')\n" +
        "    AND ABS(TRUNC(back_empty_box_time) - TRUNC(m_eta)) > 0\n" +
        "    -- 核心条件：排除那些符合条件的bl_no（即该bl_no下所有指定类型的记录状态都是empty_committed）\n" +
        "    AND bl_no NOT IN (\n" +
        "        SELECT bl_no\n" +
        "        FROM tri_tm_shipment t2\n" +
        "        WHERE t2.SHIPMENT_TYPE IN ('3','5','6','7')  -- 只考虑这些类型的记录\n" +
        "        GROUP BY bl_no\n" +
        "        -- 确保该bl_no下所有指定类型的记录状态都是empty_committed\n" +
        "        HAVING COUNT(*) = COUNT(CASE WHEN t2.CURRENT_NODE = 'empty_committed' THEN 1 ELSE NULL END)\n" +
        "    )";
    var datas4 = $.queryService.jdbcTemplate.queryForList(sql4);
    logmsg("还箱节点查询到的数据为"+common.toJson(datas4))
    if(datas4.size()>0){
        datas3.addAll(datas4)
    }
    var logwireHost = common.get_preference($,'LogwireHost', '');    // 1、构造excel数据
    var title="project logistics tracking"
    if (logwireHost.indexOf('172')>=0 || logwireHost.indexOf('uat')>=0) {
        title="project logistics tracking(测试)"
    }
    var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
    content += "<h4>Dear All,<br>Please find attached projects logistics tracking status.<br>If any doubts, please contact with PV_Stent_Logistics@trinasolar.com. <br>Thanks for support!</h4>"
    var emailList = common.arrayList();//接收邮箱列表
    emailList.add("PV_Stent_Logistics@trinasolar.com")
    /*var contact_list=$.queryService.select("md_contact_with_carrier").eq("party__type","carrier").eq("party__id",key).findAll()
    if(contact_list.size()>0){
        //承运商需要有联系人
        var emailList = common.arrayList();//接收邮箱列表
        contact_list.forEach(function (contact){
            emailList.add(contact.email)
        })
    }*/
    var emailFinalList = common.getFinalEmailList(emailList);
    var file_name="开船、到达目的港.xls"
    var file_return = common.tmKcArriveDestPortCreateEmail($,datas,file_name,datas3);
    var file_list=common.arrayList()
    var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
    var code1 = $.documentService.save(document)
    file_list.add(code1)
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","TBU开船到达目的港邮件提醒")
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