function logmsg(msg) {
    common.getLogger("**********tbu_shipment_task.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//根据图片url获取文件流
var Document = Java.type("logwire.web.service.document.Document");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");

//TBU运单开船到达目的港后邮件提醒
tasks.tbu_shipment_eta_etd_email = function ($, taskContext, args) {
    // 查询第一个sheet页的
    var sql="SELECT\n" +
        "    max(ttob.sales_area) AS SALES_AREA,\n" +
        "    max(ttob.customer) as customer_name,\n" +
        "    max(ttob.PROJECT_CODE) AS PROJECT_CODE,\n" +
        "    max(ttob.project_name) AS project_name,\n" +
        "    max(ttob.INCO_TERM) AS INCO_TERM,\n" +
        "    max(ttob.sub_pi) AS sub_pi,\n" +
        "    max(ttob.port_of_source_location_name) AS port_of_source_location_name,\n" +
        "    max(ttob.port_of_dest_location_name) AS port_of_dest_location_name,\n" +
        "    max(ttob.shipowner) AS shipowner,\n" +
        "    NVL(ttor.EQUIPMENT, '未知') as EQUIPMENT, -- 处理NULL值\n" +
        "    count(1) AS qty,\n" +
        "    max(ttob.bl_no) AS bl_no,\n" +
        "    max(ttob.carrier) AS carrier,\n" +
        "    -- 优化日期格式化：先TRUNC再加8小时，避免时分秒干扰\n" +
        "    TO_CHAR(TRUNC(max(ttob.require_etd + 1/3 )), 'YYYY-MM-DD') AS first_etd,\n" +
        "    TO_CHAR(TRUNC(max(ttob.actual_sail_time + 1/3 )), 'YYYY-MM-DD') AS m_atd,\n" +
        "    TO_CHAR(TRUNC(max(ttob.require_eta + 1/3)), 'YYYY-MM-DD') AS first_eta,\n" +
        "    TO_CHAR(TRUNC(max(ttob.eta + 1/3)), 'YYYY-MM-DD') AS m_eta,\n" +
        "    -- 处理FREE_DAYS：先转字符，避免数字/字符串对比\n" +
        "    CASE \n" +
        "        WHEN NVL(TO_CHAR(max(ttob.FREE_DAYS)), '0') = '0' THEN 'NA' \n" +
        "        ELSE TO_CHAR(max(ttob.FREE_DAYS)) \n" +
        "    END AS destination_port_free_date,\n" +
        "    -- 天数差：处理actual_sail_time为NULL的情况\n" +
        "    ABS(TRUNC(COALESCE(max(ttob.actual_sail_time), CURRENT_DATE)) - TRUNC(max(ttob.require_etd))) AS etd_day_difference,\n" +
        "    -- 简化颜色判断逻辑\n" +
        "    CASE \n" +
        "        WHEN ABS(TRUNC(COALESCE(max(ttob.actual_sail_time), CURRENT_DATE)) - TRUNC(max(ttob.require_etd))) BETWEEN 3 AND 7 THEN '黄色'\n" +
        "        WHEN ABS(TRUNC(COALESCE(max(ttob.actual_sail_time), CURRENT_DATE)) - TRUNC(max(ttob.require_etd))) > 7 THEN '红色'\n" +
        "    END AS etd_color_indicator,\n" +
        "    -- ETA天数差：处理eta为NULL的情况\n" +
        "    TRUNC(COALESCE(max(ttob.eta), CURRENT_DATE)) - TRUNC(max(ttob.require_eta)) AS eta_day_difference,\n" +
        "    CASE \n" +
        "        WHEN TRUNC(COALESCE(max(ttob.eta), CURRENT_DATE)) - TRUNC(max(ttob.require_eta)) BETWEEN 3 AND 7 THEN '黄色'\n" +
        "        WHEN TRUNC(COALESCE(max(ttob.eta), CURRENT_DATE)) - TRUNC(max(ttob.require_eta)) > 7 THEN '红色'\n" +
        "    END AS eta_color_indicator,\n" +
        "    max(ttob.exception_remark) AS exception_remark, -- 补充别名\n" +
        "    NVL(max(tc.label), '') AS logistics_operator -- 处理NULL值\n" +
        "FROM tri_tm_order_base ttob\n" +
        "LEFT JOIN TRI_TM_ORDER_RELEASE ttor ON ttob.id = ttor.order_base_id\n" +
        "LEFT JOIN TRI_CHOICE tc ON ttob.INSERT_USER = tc.VALUE AND tc.CATEGORY = 'user_id'\n" +
        "WHERE\n" +
        "    ttob.require_etd IS NOT NULL\n" +
        "    AND ttob.require_eta IS NOT null\n" +
        "    AND ttob.transport_mode != '3'\n" +
        "    AND ttob.EXECUTE_BU = 'TBU'\n" +
        "    AND ttob.insert_date >= TO_DATE('2025-10-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')\n" +
        "    AND ttob.CURRENT_NODE IN ('booking_confirmed','truck_departure','truck_entry','loaded_on_vessel','vessel_departure')\n" +
        "    AND ttor.EQUIPMENT IS NOT null\n" +
        "GROUP BY ttor.EQUIPMENT, ttor.ORDER_BASE_ID";
    var datas = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("第一个sheet查询到的数据为"+common.toJson(datas))

    //第二三个sheet页 第一个sql
    var sql3="SELECT\n" +
        "\tt.sales_area sales_area,\n" +
        "\tt.customer_name customer_name,\n" +
        "\tt.PROJECT_CODE PROJECT_CODE,\n" +
        "\tt.project_name project_name,\n" +
        "\tt.INCO_TERM INCO_TERM,\n" +
        "\tt.sub_pi sub_pi,\n" +
        "\tt.PORT_OF_SOURCE_LOCATION_NAME PORT_OF_SOURCE_LOCATION_NAME,\n" +
        "\tt.PORT_OF_DEST_LOCATION_NAME PORT_OF_DEST_LOCATION_NAME,\n" +
        "\tt.route route,\n" +
        "\tt.EQUIPMENT EQUIPMENT,\n" +
        "\tt.qty qty,\n" +
        "\tt.bl_no,\n" +
        "\tt.carrier carrier,\n" +
        "\tt.srm_box_no,\n" +
        "\tt.container_no,\n" +
        "\tt.SEAL_NO ,\n" +
        "\tTO_CHAR(t.first_etd + 1 / 3, 'YYYY-MM-DD') AS first_etd,\n" +
        "\t-- 格式化 ETD \n" +
        "\tTO_CHAR(t.m_atd + 1 / 3, 'YYYY-MM-DD') AS m_atd,\n" +
        "\t-- 格式化 ATD \n" +
        "\tTO_CHAR(t.first_eta + 1 / 3, 'YYYY-MM-DD') AS first_eta,\n" +
        "\t-- 格式化 First ETA \n" +
        "\tTO_CHAR(t.m_eta + 1 / 3, 'YYYY-MM-DD') AS m_eta,\n" +
        "\t-- 格式化 ETA \n" +
        "\tt.free_days destination_port_free_date,\n" +
        "\tTO_CHAR(t.destination_pickup_time + 1 / 3, 'YYYY-MM-DD') AS destination_pickup_time,\n" +
        "\t--提重箱时间 \n" +
        "\tTO_CHAR(t.back_empty_box_time + 1 / 3, 'YYYY-MM-DD') AS empty_container_finish_time,\n" +
        "\t--提空箱时间 \n" +
        "\tt.shipment_no shipment_no,\n" +
        "\t-- 计算天数差（忽略时间部分，只算日期差） \n" +
        "\tABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS days_port_day_difference,\n" +
        "\t-- 根据天数差标记颜色 \t\n" +
        "\tCASE\n" +
        "\t\t WHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 5 \n" +
        "         AND ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 14 THEN '黄色'\n" +
        "\t\tWHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 14 THEN '红色'\n" +
        "\tEND AS days_port_color_indicator,\n" +
        "\tABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS empty_container_day_difference,\n" +
        "\tCASE\n" +
        "\t\tWHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 14 \n" +
        "         AND ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 21 THEN '黄色'\n" +
        "\t\tWHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 21 THEN '红色'\n" +
        "\tEND AS empty_container_color_indicator,\n" +
        "\tttob.exception_remark,\n" +
        "\ttc.label AS logistics_operator\n" +
        "FROM\n" +
        "\ttri_tm_shipment t\n" +
        "JOIN TRI_TM_ORDER_BASE ttob \n" +
        "    ON\n" +
        "\tt.ORDER_BASE_NO = ttob.ORDER_BASE_NO\n" +
        "LEFT JOIN TRI_CHOICE tc ON ttob.INSERT_USER=tc.VALUE AND tc.CATEGORY ='user_id'\t\n" +
        "WHERE\n" +
        "\tt.m_eta IS NOT NULL\n" +
        "\tAND t.EXECUTE_BU = 'TBU'\n" +
        "\tAND t.SHIPMENT_TYPE IN ('3', '6', '7')\n" +
        "\tAND ttob.insert_date >= TO_DATE('2025-10-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')\n" +
        "\tAND t.CURRENT_NODE IN ('out_gate', 'vessel_arrival','customs_clearance')" ;
    var datas3 = $.queryService.jdbcTemplate.queryForList(sql3);
    logmsg("提重箱节点查询到的数据为"+common.toJson(datas3))

    //第二三个sheet页面 第二个sql
    var sql4="SELECT\n" +
        "\tt.sales_area sales_area,\n" +
        "\tt.customer_name customer_name,\n" +
        "\tt.PROJECT_CODE PROJECT_CODE,\n" +
        "\tt.project_name project_name,\n" +
        "\tt.INCO_TERM INCO_TERM,\n" +
        "\tt.sub_pi sub_pi,\n" +
        "\tt.PORT_OF_SOURCE_LOCATION_NAME PORT_OF_SOURCE_LOCATION_NAME,\n" +
        "\tt.PORT_OF_DEST_LOCATION_NAME PORT_OF_DEST_LOCATION_NAME,\n" +
        "\tt.route route,\n" +
        "\tt.EQUIPMENT EQUIPMENT,\n" +
        "\tt.qty qty,\n" +
        "\tt.bl_no,\n" +
        "\tt.carrier carrier,\n" +
        "\tt.srm_box_no,\n" +
        "\tt.container_no,\n" +
        "\tt.SEAL_NO ,\n" +
        "\tTO_CHAR(t.first_etd + 1 / 3, 'YYYY-MM-DD') AS first_etd,\n" +
        "\tTO_CHAR(t.m_atd + 1 / 3, 'YYYY-MM-DD') AS m_atd,\n" +
        "\tTO_CHAR(t.first_eta + 1 / 3, 'YYYY-MM-DD') AS first_eta,\n" +
        "\tTO_CHAR(t.m_eta + 1 / 3, 'YYYY-MM-DD') AS m_eta,\n" +
        "\tt.free_days destination_port_free_date,\n" +
        "\tTO_CHAR(t.destination_pickup_time + 1 / 3, 'YYYY-MM-DD') AS destination_pickup_time,\n" +
        "\tTO_CHAR(t.back_empty_box_time + 1 / 3, 'YYYY-MM-DD') AS empty_container_finish_time,\n" +
        "\tt.shipment_no shipment_no,\n" +
        "\tABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS days_port_day_difference,\n" +
        "\t-- 根据天数差标记颜色\t\n" +
        "\tCASE\n" +
        "\t\t WHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 5 \n" +
        "         AND ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 14 THEN '黄色'\n" +
        "\t\tWHEN ABS(TRUNC(COALESCE(t.destination_pickup_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 14 THEN '红色'\n" +
        "\tEND AS days_port_color_indicator,\n" +
        "\tABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta + 1)) AS empty_container_day_difference,\n" +
        "\tCASE\n" +
        "\t\tWHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 14 \n" +
        "         AND ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) <= 21 THEN '黄色'\n" +
        "\t\tWHEN ABS(TRUNC(COALESCE(t.back_empty_box_time, CURRENT_TIMESTAMP)) - TRUNC(t.m_eta)) > 21 THEN '红色'\n" +
        "\tEND AS empty_container_color_indicator,\n" +
        "\tttob.exception_remark,\n" +
        "\ttc.label AS logistics_operator\n" +
        "FROM\n" +
        "\ttri_tm_shipment t\n" +
        "JOIN TRI_TM_ORDER_BASE ttob ON t.ORDER_BASE_NO =ttob.ORDER_BASE_NO \n" +
        "LEFT JOIN TRI_CHOICE tc ON ttob.INSERT_USER=tc.VALUE AND tc.CATEGORY ='user_id'\t\n" +
        "WHERE\n" +
        "\tt.back_empty_box_time IS NOT NULL\n" +
        "\tAND t.m_eta IS NOT NULL\n" +
        "\tAND t.EXECUTE_BU = 'TBU'\n" +
        "\tAND ttob.insert_date >= TO_DATE('2025-10-01 00:00:00', 'YYYY-MM-DD HH24:MI:SS')\n" +
        "\tAND t.SHIPMENT_TYPE IN ('3', '6', '7')\n" +
        "\tAND t.CURRENT_NODE IN ('empty_committed', 'out_gate')\n" +
        "\tAND ABS(TRUNC(t.back_empty_box_time) - TRUNC(t.m_eta)) > 0\n" +
        "\t-- 核心条件：排除那些符合条件的bl_no（即该bl_no下所有指定类型的记录状态都是empty_committed）\n" +
        "\tAND t.bl_no NOT IN (\n" +
        "\tSELECT\n" +
        "\t\tbl_no\n" +
        "\tFROM\n" +
        "\t\ttri_tm_shipment t2\n" +
        "\tWHERE\n" +
        "\t\tt2.SHIPMENT_TYPE IN ('3', '6', '7')\n" +
        "\t\t-- 只考虑这些类型的记录\n" +
        "\tGROUP BY\n" +
        "\t\tbl_no\n" +
        "\t\t-- 确保该bl_no下所有指定类型的记录状态都是empty_committed\n" +
        "\tHAVING\n" +
        "\t\tCOUNT(*) = COUNT(CASE WHEN t2.CURRENT_NODE = 'empty_committed' THEN 1 ELSE NULL END)\n" +
        "                    )";
    var datas4 = $.queryService.jdbcTemplate.queryForList(sql4);
    logmsg("还箱节点查询到的数据为"+common.toJson(datas4))
    if(datas4.size()>0){
        datas3.addAll(datas4)
    }
    var d_inco_datas=common.arrayList()
    var f_c_inco_datas=common.arrayList()
    datas3.forEach(function (data_item){
        if(data_item.INCO_TERM && data_item.INCO_TERM.indexOf("D")==0){
            d_inco_datas.add(data_item)
        }
        if(data_item.INCO_TERM && (data_item.INCO_TERM.indexOf("F")==0 || data_item.INCO_TERM.indexOf("C")==0 )){
            f_c_inco_datas.add(data_item)
        }
    })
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
    var file_name="Tracker Projects Delivery Schedule Tracking.xls"
    ys_Sort(datas)
    ys_Sort(d_inco_datas)
    ys_Sort(f_c_inco_datas)
    var file_return = common.tmKcArriveDestPortCreateEmail($,datas,file_name,d_inco_datas,f_c_inco_datas);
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
function ys_Sort(arr) {
    var length = arr.length;
    // 记录右侧最后一次交换位置
    var lastRightExchangeIndex = 0;
    // 记录左侧最后一次交换位置
    var lastLeftExchangeIndex = 0;
    // 无序数列的右边界，每次比较只需要比到这里为止
    var rightSortBorder = length - 1;
    // 无序数列的左边界，每次比较只需要比到这里为止
    var leftSortBorder = 0;
    for (var j = 0; j < arr.length; j++) {
        if(arr[j].etd_color_indicator=='红色' || arr[j].eta_color_indicator=='红色' || arr[j].days_port_color_indicator=='红色' || arr[j].empty_container_color_indicator=='红色'){
            arr[j].color_sort=1
        }else if(arr[j].etd_color_indicator=='黄色' ||arr[j].eta_color_indicator=='黄色' || arr[j].days_port_color_indicator=='黄色' || arr[j].empty_container_color_indicator=='黄色'){
            arr[j].color_sort=2
        }else{
            arr[j].color_sort=3
        }

    }
    for (var i = 0; i < length / 2; i++) {
        var isSorted = true;
        for (var j = i; j < rightSortBorder; j++) {
            if (arr[j].color_sort > arr[j + 1].color_sort) {
                var middle = arr[j];
                arr[j] = arr[j+1];
                arr[j+1] = middle
                isSorted = false;
                lastRightExchangeIndex = j;
            }
        }
        rightSortBorder = lastRightExchangeIndex;
        if (isSorted) {
            break;
        }
        for (var j = length - i - 1; j > leftSortBorder; j--) {
            if (arr[j - 1].color_sort > arr[j].color_sort) {
                // [arr[j], arr[j - 1]] = [arr[j - 1], arr[j]];
                var middle = arr[j];
                arr[j] = arr[j-1];
                arr[j-1] = middle
                isSorted = false;
                lastLeftExchangeIndex = j;
            }
        }
        leftSortBorder = lastLeftExchangeIndex;
        if (isSorted) {
            break;
        }
    }
}