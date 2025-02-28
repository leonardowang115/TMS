function logmsg(msg) {
    common.getLogger("**********scp2.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
//上传基础订单的提单图片
actions.upload_loading_bill = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var row=rows[0]
    var file=aux.image_group
    var user = $.userName;
    row.put("image_group",file)
    /*row.put("delivery_number",aux.delivery_number)
    row.put("delivery_time",aux.delivery_time)*/
    row.put("on_board_time",aux.on_board_time)
    row.put("file_upload_time",common.now())
    row.put("file_upload_user",user)
    row.put("loading_upload_status","1")
    $.queryService.update("order_base",row,"image_group","on_board_time","file_upload_time","file_upload_user","loading_upload_status");
    //提单上传完成之后调用cms提单回传接口


    var list=common.arrayList()
    if ((!(common.isNullOrEmpty(row.bl_no)||common.isNullOrEmpty(row.booking_no))) && row.order_type.indexOf("海外")>=0){
        list.add(row)
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        try {
            //调用提单信息回传接口
            adapterProtocolService.outputs(null, "blInformationReturn", list);
        } catch (e) {
        }
    }
    response.message = '上传成功'
}
//导入发货通知前校验结算地址
common.check_settlement_address= function ($, settlement_address){
    //var list=$.queryService.select("location").eq("location_xid",settlement_address.toUpperCase()).eq("is_active","Y").findAll("location_gid")
    var sql="select location_gid from location where is_active='Y' and  location_xid= '"+settlement_address.toUpperCase() +"'";
    var list=$.jdbcTemplate.queryForList(sql);
    if (list.length<1){
        return '目的地:'+settlement_address+'不存在或已停用'
    }else{
        return 'ok'
    }
}
//基础订单-运单查询--打开panel
actions.orderBaseOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var list = $.queryService.select("ob_shipQuery").eq("order_base_gid",row.order_base_gid).findAll();

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'orderBaseOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'orderBaseOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}

//反馈发运计划信息--打开panel
actions.deliveryPlanOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var datas = common.arrayList();
    var row=rows[0]
    datas=$.queryService.select("delivery_plan_containers").eq("delivery_plan_gid",row.delivery_plan_gid).orderBy("insert_date", true).findAll()
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    if(row.sales_area=='CHINA' || row.sales_area=='CHN'){
        //国内运力登记
        response.appendData({
            'name': 'domesticData',
            'value': {
                rows: datas
            }
        })
        response.appendData(common.arrayList({
            'rawEventName': 'domesticData.showDialog',
            'rawEventData': 'data'
        }))
    }else{
        //海外运力登记
        response.appendData({
            'name': 'testData',
            'value': {
                rows: datas
            }
        })
        response.appendData(common.arrayList({
            'rawEventName': 'testData.showDialog',
            'rawEventData': 'data'
        }))
    }
}
//添加运力确认按钮
actions.deliveryPlanFeedback = function($,namespace, request, response) {
    var aux = request.body.aux;
    var testData = aux.testData;  //运力信息
    if(aux.type=='page'){
        var row = aux.rows   //page页的发货计划
    }else{
        var row = aux.rows[0];  //勾选的发货计划
    }
    $.queryService.delete("delivery_plan_containers").eq("delivery_plan_gid", row.delivery_plan_gid).execute()
    //var delivery_plan_containers_list=testData.rows
    var delivery_plan_containers_list=common.arrayList()
    testData.rows.forEach(function (rowElement) {
        var insert_map=common.hashMap()
        if (common.isNullOrEmpty(rowElement.bidding_status)){
            //如果没有招标状态表示海外
            insert_map.put("container_mode",rowElement.container_mode)
            insert_map.put("container_quantity",rowElement.container_quantity)
            insert_map.put("latest_cancel_date",rowElement.latest_cancel_date)
            insert_map.put("latest_release_date",rowElement.latest_release_date)
            insert_map.put("latest_packing_date",rowElement.latest_packing_date)
            insert_map.put("port_of_load_location_gid",rowElement.port_of_load_location_gid)
            insert_map.put("carrier",rowElement.carrier)
            insert_map.put("etd_barge",rowElement.etd_barge)
            insert_map.put("etd_seaport",rowElement.etd_seaport)
            insert_map.put("eta",rowElement.eta)
            insert_map.put("ft",rowElement.ft)
            insert_map.put("remark",rowElement.remark)
        }else{
            insert_map.put("bidding_status",rowElement.bidding_status)
            insert_map.put("remark",rowElement.remark)
        }
        insert_map.put("delivery_plan_gid",row.delivery_plan_gid)
        var xid=$.businessNumberService.generateByCode("dp_container_xid")
        insert_map.put("dp_containers_xid",xid);
        insert_map.put("dp_containers_gid","TRINA."+xid);
        delivery_plan_containers_list.add(insert_map)
    })
    logmsg("===========插入之前的数据为"+common.toJson(delivery_plan_containers_list))
    $.queryService.batchInsert("delivery_plan_containers", delivery_plan_containers_list)
    //返回成功信息
    response.code = "none";
    response.message = "更新成功";
}
//发货计划作废
actions.delivery_plan_cancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var update_list=common.arrayList()
    rows.forEach(function (row) {
        var item=$.queryService.select("delivery_plan").eq("delivery_plan_gid",row.delivery_plan_gid).findAll()[0]
        item.put("form_status","delete")
        update_list.add(item)
    })
    $.queryService.batchUpdate("delivery_plan", update_list,"form_status")
    response.code = "none";
    response.message = "作废成功";
}
//发货计划反馈按钮
actions.delivery_plan_feedback = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var update_list=common.arrayList()
    var error_message=''
    rows.forEach(function (row) {
        //查询运力信息
        var plan_container_lilst=$.queryService.select("delivery_plan_containers").eq("delivery_plan_gid",row.delivery_plan_gid).findAll()
        if (plan_container_lilst.length>0){
            var item=$.queryService.select("delivery_plan").eq("delivery_plan_gid",row.delivery_plan_gid).findAll()[0]
            if (item.form_status=='delete'){
                error_message+='发货计划['+row.delivery_plan_xid+"]为已作废状态,不能反馈;"
            }else{
                //更新状态为已反馈
                item.put("form_status","feedback")
                update_list.add(item)
            }
        }else{
            error_message+='请先维护发货计划为['+row.delivery_plan_xid+"]的运力信息;"
        }
    })
    if (common.isNullOrEmpty(error_message)){
        $.queryService.batchUpdate("delivery_plan", update_list,"form_status")
        //调用反馈接口
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        adapterProtocolService.outputs(null,"logistics_information_feedback", update_list);
        response.code = "none";
        response.message = "反馈成功";
    }else{
        response.message = error_message;
        response.messageType = 'error'
    }


}
//发运数据校验
common.is_field_exist=function($,str,filed_name,str2,str3){
    var sql;
    if ("起运港".equals(filed_name)){
        sql="select location_gid from location " +
            "where location_gid =upper('"+str+"')"+
            " and IS_ACTIVE='Y'";
    }else if("目的港".equals(filed_name)){
        sql="select location_gid from location " +
            "where location_gid = upper('"+str+"')"
    }else if("目的地".equals(filed_name)){
        sql="select location_gid from location " +
            "where location_gid = '"+str+"'" +
            " and IS_ACTIVE='Y'"
    }else if("销售区域".equals(filed_name)){
        sql="select des from tri_basemodel where (query_type='SALE_ZONE_TO_COST_CENTER' and sou1=upper('"+str+"')) or '"+str2+"' is not null " +
            "union all\n" +
            "select des from tri_basemodel where (query_type='CREATE_TEAM_TO_COST_CENTER' and sou1=upper('"+str+"')) or '"+str2+"' is not null"
        throw sql
    }else if("eflow号".equals(filed_name)){
        sql="SELECT 1 FROM dual WHERE  regexp_like   ('"+str+"','^[0-9]*$')" +
            " OR '"+str+"' IS  NULL"
    }else if("船公司".equals(filed_name)){
        sql="SELECT 1  FROM Vessel WHERE VESSEL_XID='"+str+"'" +
            " UNION ALL " +
            "SELECT 1 FROM DUAL WHERE '"+str+"' IS NULL"
    }else if("始发地".equals(filed_name)){
        sql="select location_gid from location " +
            "where location_gid = '"+str+"'" +
            " and IS_ACTIVE='Y'"
    }else if("贸易条款".equals(filed_name)){
        sql="SELECT inco_term_gid FROM inco_term " +
            "WHERE inco_term_xid =upper('"+str+"')"
    }else if("车型厢型".equals(filed_name)){
        sql="select equipment_group_gid from equipment_group " +
            "where equipment_group_xid = upper('"+str+"')"
    }else if("物料编码".equals(filed_name)){
        sql="select packaged_item_gid from packaged_item " +
            "where packaged_item_xid =upper('"+str+"')"
    }else if("报价形式".equals(filed_name)){
        sql="SELECT case when '"+str+"' = '招标' then '1' when '"+str+"' = '询价' then '2' when '"+str+"' = '约价' then '3' when '"+str+"' = '指代' and upper('"+str2+"') = 'EXW' then '5' else '4' end FROM DUAL where '"+str+"' " +
            "in ('招标', '询价', '约价', '大表格','指代')"
    }else if("成本中心".equals(filed_name)){
        // sql="SELECT COSTCENTERCODE des from VW_OTM_DomesticTransApp@otm_to_bpm WHERE TASKID=trim('"+str+"') " +
        sql="SELECT COST_CENTER_CODE des from TRI_VW_OTM_DOMESTICTRANSAPP WHERE TASK_ID=trim('"+str+"') " +
            "union all " +
            "SELECT DES FROM tri_basemodel WHERE query_type='SALE_ZONE_TO_COST_CENTER' and sou1=upper('"+str2+"') AND SOU2 = UPPER('"+str3+"')\n" +
            "union all " +
            "SELECT DES FROM tri_basemodel WHERE query_type='SALE_ZONE_TO_COST_CENTER' and sou1=upper('"+str2+"') AND SOU2 IS NULL"
    }else if("结算公司".equals(filed_name)){
        sql="select 1 from tri_erp_id where code= '"+str+"' " +
            "union all " +
            "select 1 from dual where '"+str+"' = 'TCZ[N]' " +
            "union all " +
            "select 1 from dual where '"+str+"' = 'TST[N]'"
    }else if("多式联运".equals(filed_name)){
        sql="select value from tri_choice where category = 'multimodal_transport' and  label = '"+str+"'"
    }
    logmsg("===sql====" + sql);
    var list = $.jdbcTemplate.queryForList(sql);
    logmsg("===list====" + list);
    if (list.size()<=0){
        return true;
    }else {
        return false;
    }
}

//校验发货计划接口参数
common.check_delivery_plan_params=function($,item,check_map){
    if (scpStrIsNullOrEmpty(item.line_gid)){
        throw '行ID为空;'
    }
    if (scpStrIsNullOrEmpty(item.sync_identifier)){
        throw '行id为'+item.line_gid+'同步标识为空;'
    }
    if (scpStrIsNullOrEmpty(item.delivery_plan_id)){
        throw '行id为'+item.line_gid+'发货计划id为空;'
    }
    if (scpStrIsNullOrEmpty(item.sales_area)){
        throw '行id为'+item.line_gid+'销售区域为空;'
    }else {
        var check_list = common.arrayList();
        if (!check_map.sales_area) {
            check_map.sales_area = $.queryService.select("saleZoneQuery").findAll("des");
        }
        check_list = check_map.sales_area;
        var check = true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].des == item.sales_area) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'销售区域填写不正确;'
        }
    }
    if (scpStrIsNullOrEmpty(item.source_type)){
        throw '行id为'+item.line_gid+'来源类型为空;'
    }else {
        var check_list = common.arrayList();
        if (!check_map.source_type) {
            check_map.source_type = $.queryService.select("choice").eq("category","source_type").findAll()
        }
        check_list = check_map.source_type;
        var check = true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].label == item.source_type) {
                check = false;
                item.source_type=check_list[i].value
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'来源类型填写不正确;'
        }
    }
    if(scpStrIsNullOrEmpty(item.distribution_channel)){
        throw '行id为'+item.line_gid+'销售渠道为空;'
    }else {
        var distribution_channel_check_list = common.arrayList();
        if (!check_map.distribution_channel) {
            // check_map里没有销售渠道数据
            check_map.distribution_channel = $.queryService.select("choice").eq("category","channel").findAll();
        }
        distribution_channel_check_list = check_map.distribution_channel;
        var check_distribution_channel = true;
        for (var i = 0; i < distribution_channel_check_list.length; i++) {
            if (distribution_channel_check_list[i].value == item.distribution_channel) {
                check_distribution_channel = false;
                break;
            }
        }
        if (check_distribution_channel) {
            throw '行id为'+item.line_gid+'销售渠道填写不正确;'
        }
    }
    if(scpStrIsNullOrEmpty(item.transport_mode)){
        throw '行id为'+item.line_gid+'运输方式为空;'
    }else{
        if (item.transport_mode=='BY SEA'){
            if(scpStrIsNullOrEmpty(item.destination_port)){
                throw '行id为'+item.line_gid+'的运输方式为海运时,目的港必填;'
            }
            item.transport_mode=2
        }else if(item.transport_mode=='BY TRUCK'){
            item.transport_mode=1
        }else if(item.transport_mode=='BY AIR'){
            item.transport_mode=3
            throw '行id为'+item.line_gid+'运输方式不能为空运;'
        }else{
            throw '行id为'+item.line_gid+'运输方式填写不正确;'
        }
    }
    /*if(scpStrIsNullOrEmpty(item.customer)){
        throw '行id为'+item.line_gid+'客户名称为空;'
    }else {
        var check_list = common.arrayList();
        if (!check_map.customer) {
            // check_map里没有客户名称
            check_map.customer = $.queryService.select("customerQuery").findAll("location_xid");
        }
        check_list = check_map.customer;
        var check = true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].location_xid == item.customer) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'客户名称填写不正确;'
        }
    }*/

    if(scpStrIsNullOrEmpty(item.pi_no)){
        throw '行id为'+item.line_gid+'PI号为空;'
    }
    //fob货代校验
    /*if(!scpStrIsNullOrEmpty(item.fob_forwarder)){
        var check_list = common.arrayList();
        if (!check_map.fob_forwarder) {
            // check_map里没有fob货代
            check_map.fob_forwarder = $.queryService.select("fobServprovQuery").findAll("loc__location_xid");
        }
        check_list = check_map.fob_forwarder;
        var check = true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].loc__location_xid == item.fob_forwarder) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'FOB货代填写不正确;'
        }
    }*/
    /*if(scpStrIsNullOrEmpty(item.source_location)){
        throw '行id为'+item.line_gid+'货源地为空;'
    }else {
        var check_list = common.arrayList();
        if (!check_map.source_location) {
            check_map.source_location = $.queryService.select("production_base").findAll("product_base");
        }
        check_list = check_map.source_location;
        var check = true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].product_base == item.source_location) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'货源地填写不正确;'
        }
    }*/

    if(!scpStrIsNullOrEmpty(item.destination_port)){
        var check_list = common.arrayList();
        if (!check_map.destination_port) {
            // check_map里没有目的港数据
            check_map.destination_port = $.queryService.select("portQuery").findAll("location_xid");
        }
        check_list = check_map.destination_port;
        var check= true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].location_xid == item.destination_port) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'目的港填写不正确;'
        }
    }
    if(scpStrIsNullOrEmpty(item.product_family)){
        throw '行id为'+item.line_gid+'产品族为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.product_family) {
            // check_map里没有目的港数据
            check_map.product_family = $.queryService.select("item_query").findAll("packaged_item_xid");
        }
        check_list = check_map.product_family;
        var check= true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].packaged_item_xid == item.product_family) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'产品族填写不正确;'
        }
    }
    if(scpStrIsNullOrEmpty(item.product_range)){
        throw '行id为'+item.line_gid+'产品系列为空;'
    }if(scpStrIsNullOrEmpty(item.power)){
        throw '行id为'+item.line_gid+'需求功率为空;'
    }if(scpStrIsNullOrEmpty(item.plan_shipment_quantity)){
        throw '行id为'+item.line_gid+'计划发运数量为空;'
    }if(scpStrIsNullOrEmpty(item.total_power)){
        throw '行id为'+item.line_gid+'总功率为空;'
    }if(scpStrIsNullOrEmpty(item.origin_location)){
        throw '行id为'+item.line_gid+'排产地为空;'
    }
    if (!common.isNullOrEmpty(item.power) && common.isNullOrEmpty(item.total_mw)){
        item.total_mw=(item.plan_shipment_quantity * item.power)/1000000
    }
    if(!scpStrIsNullOrEmpty(item.inco_term)){
        var check_list = common.arrayList();
        if (!check_map.inco_term) {
            // check_map里没有贸易条款
            check_map.inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
        }
        check_list = check_map.inco_term;
        var check= true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].inco_term_gid == item.inco_term) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'贸易条款填写不正确;'
        }
    }
    if(scpStrIsNullOrEmpty(item.plan_release_date)){
        throw '行id为'+item.line_gid+'计划放货日期为空;'
    }if(scpStrIsNullOrEmpty(item.sales_month)){
        throw '行id为'+item.line_gid+'销售月份为空;'
    }if(scpStrIsNullOrEmpty(item.log_work_group)){
        throw '行id为'+item.line_gid+'物流工作组为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.base_query) {
            //check_map里没有工作组数据
            check_map.base_query = $.queryService.select("basequery").eq("query_type","WORK_GROUP").findAll("des");
        }
        check_list = check_map.base_query;
        var check= true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].des == item.log_work_group) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'物流工作组填写不正确;'
        }
    }
    //是否国内发货计划
    if (item.sales_area=='CHINA' || item.sales_area=='CHN'){
        //国内包装规格必填
        if(scpStrIsNullOrEmpty(item.packing_specification)){
            throw '行id为'+item.line_gid+'的包装规格国内必填;'
        }
        if(scpStrIsNullOrEmpty(item.customer_inco_term)){
            item.customer_inco_term='DDP'
        }
    }else {
        //国际客户贸易条款必填
        if(scpStrIsNullOrEmpty(item.customer_inco_term)){
            throw '行id为'+item.line_gid+'的客户贸易条款国际必填;'
        }
    }
    //是否dom校验
    if(scpStrIsNullOrEmpty(item.is_odm)){
        throw '行id为'+item.line_gid+'是否odm为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.is_odm) {
            //check_map里没有是否dom
            check_map.is_odm = $.queryService.select("choice").eq("category","是否").findAll();
        }
        check_list = check_map.is_odm;
        var check= true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].label == item.is_odm) {
                check = false;
                item.is_odm=check_list[i].value
                break;
            }
        }
        if (check) {
            throw '行id为'+item.line_gid+'的是否odm填写不正确;'
        }
    }
}
//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}
//校验发货通知接口参数
common.check_delivery_advive_params=function($,item,check_map){
    if (scpStrIsNullOrEmpty(item.sync_identifier)){
        throw '同步标识为空;'
    }
    if (scpStrIsNullOrEmpty(item.shipping_advice_id)){
        throw '发货通知单号为空;'
    }
    if (scpStrIsNullOrEmpty(item.shipping_advice_line_id)){
        throw '发货通知行号为空;'
    }
    // if (scpStrIsNullOrEmpty(item.rr_quarter)){
    //     throw '销售确认季度为空;'
    // }
    if (scpStrIsNullOrEmpty(item.channel)){
        throw '销售类型为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.channel) {
            // check_map里没有销售类型数据
            check_map.channel = $.queryService.select("choice").eq("category","channel").findAll();
        }
        check_list = check_map.channel;
        var check = true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].value == item.channel) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '销售类型填写不正确;'
        }
    }
    if(scpStrIsNullOrEmpty(item.sales_area)){
        throw '发货通知id为'+item.shipping_advice_id+'销售区域为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.sales_area) {
            check_map.sales_area = $.queryService.select("saleZoneQuery").findAll("des");
        }
        check_list = check_map.sales_area;
        var check= true;
        for (var i = 0; i < check_list.length; i++) {
            if (check_list[i].des == item.sales_area) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '发货通知id为'+item.shipping_advice_id+'销售区域填写不正确;'
        }
    }

    if (scpStrIsNullOrEmpty(item.pi_no)){
        throw 'PI No为空;'
    }
    logmsg("============得到的为"+common.toJson(item))
    var shipping_advice_lines = item.lines;
    //判断组件料件
    var sp_type="料件"
    /*var sp_type_list=common.arrayList()
    shipping_advice_lines.forEach(function (sal) {
        if (!common.isNullOrEmpty(sal.type)){
            sp_type_list.add(sal.type)
        }
    })
    var zjlj_list= $.queryService.select("item_query").in("packaged_item_xid",sp_type_list).findAll("item__attribute1")
    zjlj_list.forEach(function (zjlj) {
            if (!common.isNullOrEmpty(zjlj.item__attribute1) && zjlj.item__attribute1.indexOf("组件")>=0){
                sp_type='组件'
            }
    })*/
    sp_type='组件'
    for (var i = 0; i < shipping_advice_lines.length; i++) {
        var check_gpi_no_flag=true
        var line=shipping_advice_lines[i];
        if (line.lineSyncIdentifier == 'D') {
            continue;
        }
        if (i == 0) {
            if (!scpStrIsNullOrEmpty(line.free_qty)) {
                item.free_qty = parseInt(line.free_qty)
            }else {
                item.free_qty = 0;
            }
        }else {
            if (!scpStrIsNullOrEmpty(line.free_qty)) {
                item.free_qty = item.free_qty + parseInt(line.free_qty);
            }
        }

        if (scpStrIsNullOrEmpty(line.shipping_advice_line_id)){
            throw '发货通知单号为['+item.shipping_advice_id+']的发货通知行号为空;'
        }
        // 各明细总片数、CTR是否一致
        if (scpStrIsNullOrEmpty(line.total_qty)){
            throw '发货通知单号为['+item.shipping_advice_id+']的总片数为空;'
        }else{
            if (line.total_qty<=0){
                throw '发货通知单号为['+item.shipping_advice_id+']的总片数小于等于0'
            }else{
                if (i > 0) {
                    if (line.total_qty != shipping_advice_lines[0].total_qty) {
                        throw '发货通知单['+item.shipping_advice_id+']的明细上总片数不一致';
                    }
                }
            }
        }
        if (scpStrIsNullOrEmpty(line.ctr)){
            // throw '发货通知单号为['+item.shipping_advice_id+']的ctr为空;'
        }else{
            if (line.ctr<=0){
                throw '发货通知单号为['+item.shipping_advice_id+']的ctr小于等于0'
            }else{
                if (i > 0) {
                    if (line.ctr != shipping_advice_lines[0].ctr) {
                        throw '发货通知单['+item.shipping_advice_id+']的明细上CTR不一致';
                    }
                }
            }
        }
        if (scpStrIsNullOrEmpty(line.lot_line_id)){
            //表示lot后置的情况
            if (scpStrIsNullOrEmpty(line.total_qty)){
                throw '发货通知单号为['+item.shipping_advice_id+']的总片数为空;'
            }else{
                if (line.total_qty<=0){
                    throw '发货通知单号为['+item.shipping_advice_id+']的总片数小于等于0'
                }else{
                    if (scpStrIsNullOrEmpty(line.qty) || line.qty==0){
                        line.qty=line.total_qty
                    }else{
                        if (line.qty!=line.total_qty) {
                            throw '发货通知单号为['+item.shipping_advice_id+']的片数填写不正确'
                        }
                    }
                }
            }
            if (!scpStrIsNullOrEmpty(line.power)) {
                //lot后置时，若power不为空，则计算总功率
                item.power = line.power * line.qty;
                item.total_mw = (line.power * line.qty)/1000000;
            }
            if (item.sales_area=='CHN' || item.sales_area=='CHINA'){
                item.order_type='国内'+sp_type
            }else{
                item.order_type='海外'+sp_type
            }
            if (!scpStrIsNullOrEmpty(line.type)){
                var check_list = $.queryService.select("item_query").eq("packaged_item_xid",line.type).findAll("item__attribute1");
                if (check_list.length && check_list[0].item__attribute1=='靠架'){
                    line.gpi_no=item.pi_no
                }
            }
            //2023-7-3 lwl lot号为空时也进行港口基础数据校验
            if (!_isNullOrEmpty(line.port)) {
                if (!check_map.port) {
                    var port_check_list = $.queryService.select("location").eq("location_xid",line.port).findAll();
                    if (port_check_list.size() <= 0) {
                        throw '根据发货通知单号为['+item.shipping_advice_id+']的港口，查不到运输点基础数据，请联系业务人员处理;'
                    }else {
                        check_map.port = port_check_list;
                    }
                }

                var check_list = check_map.port;
                var check = true;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].location_xid == line.port) {
                        line.destination_port_gid = check_list[j].location_gid;
                        check = false;
                        break;
                    }
                }
                if (check) {
                    var port_check_list = $.queryService.select("location").eq("location_xid",line.port).findAll();
                    if (port_check_list.size() <= 0) {
                        throw '根据发货通知单号为['+item.shipping_advice_id+']的港口，查不到运输点基础数据，请联系业务人员处理;'
                    }else {
                        check_map.port.addAll(port_check_list);
                        line.destination_port_gid = port_check_list[0].location_gid;
                    }
                }
            }

        }else{
            //表示非lot后置的情况
            var type_list= $.queryService.select("item_query").eq("packaged_item_xid",line.type).findAll("item__attribute1")
            if (!common.isNullOrEmpty(line.type) && type_list.length>0 && type_list[0].item__attribute1=='组件'){
                if (scpStrIsNullOrEmpty(line.reservoir_area)){
                    // throw '发货通知单号为['+item.shipping_advice_id+']的库区为空;'
                }else {
                    var reservoir_area_check = $.queryService.select("location").eq("location_gid","TRINA."+line.reservoir_area).findAll();
                    if (reservoir_area_check.size() <= 0) {
                        throw '根据发货通知单号为['+item.shipping_advice_id+']的库区['+line.reservoir_area+']查不到数据，请联系业务人员处理'
                    }
                }
                if (scpStrIsNullOrEmpty(line.reservoir_area_code)){
                    throw '发货通知单号为['+item.shipping_advice_id+']的库区编码为空;'
                }
            }
            /*if (scpStrIsNullOrEmpty(line.warehouse_id)){
                throw '发货通知单号为['+item.shipping_advice_id+']的仓库编码为空;'
            }
            if (scpStrIsNullOrEmpty(line.warehouse_name)){
                throw '发货通知单号为['+item.shipping_advice_id+']的仓库名称为空;'
            }*/

            if (_isNullOrEmpty(line.inco_term) && _isNullOrEmpty(line.customer_inco_term)) {
                throw '发货通知单号为['+item.shipping_advice_id+']的贸易条款和客户贸易条款不能同时为空;'
            }else {
                // 贸易条款非空时，校验是否准确
                if (!_isNullOrEmpty(line.inco_term)) {
                    var check_list = common.arrayList();
                    if (!check_map.inco_term) {
                        // check_map里没有贸易条款
                        check_map.inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
                    }
                    check_list = check_map.inco_term;
                    var check= true;
                    for (var j = 0; j < check_list.length; j++) {
                        if (check_list[j].inco_term_gid == line.inco_term) {
                            check = false;
                            break;
                        }
                    }
                    if (check) {
                        throw '发货通知单号为['+item.shipping_advice_id+']的贸易条款填写不正确;'
                    }
                }
                // 客户贸易条款非空时，校验是否准确
                if (!_isNullOrEmpty(line.customer_inco_term)) {
                    var check_list = common.arrayList();
                    if (!check_map.inco_term) {
                        // check_map里没有贸易条款
                        check_map.inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
                    }
                    check_list = check_map.inco_term;
                    var check= true;
                    for (var j = 0; j < check_list.length; j++) {
                        if (check_list[j].inco_term_gid == line.customer_inco_term) {
                            check = false;
                            break;
                        }
                    }
                    if (check) {
                        throw '发货通知单号为['+item.shipping_advice_id+']的客户贸易条款填写不正确;'
                    }
                }
                // 相互赋值
                if (_isNullOrEmpty(line.inco_term)) {
                    line.inco_term = line.customer_inco_term;
                }
                if (_isNullOrEmpty(line.customer_inco_term)) {
                    line.customer_inco_term = line.inco_term;
                }
            }
            // if (scpStrIsNullOrEmpty(line.inco_term)){
            //     throw '发货通知单号为['+item.shipping_advice_id+']的贸易条款为空;'
            // }else{
            //     var check_list = common.arrayList();
            //     if (!check_map.inco_term) {
            //         // check_map里没有贸易条款
            //         check_map.inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
            //     }
            //     check_list = check_map.inco_term;
            //     var check= true;
            //     for (var i = 0; i < check_list.length; i++) {
            //         if (check_list[i].inco_term_gid == line.inco_term) {
            //             check = false;
            //             break;
            //         }
            //     }
            //     if (check) {
            //         throw '发货通知单号为['+item.shipping_advice_id+']的贸易条款填写不正确;'
            //     }
            // }
            // if (scpStrIsNullOrEmpty(line.customer_inco_term)){
            //     throw '发货通知单号为['+item.shipping_advice_id+']的客户贸易条款为空;'
            // }else{
            //     var check_list = common.arrayList();
            //     if (!check_map.customer_inco_term) {
            //         // check_map里没有贸易条款
            //         check_map.customer_inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
            //     }
            //     check_list = check_map.customer_inco_term;
            //     var check= true;
            //     for (var i = 0; i < check_list.length; i++) {
            //         if (check_list[i].inco_term_gid == line.customer_inco_term) {
            //             check = false;
            //             break;
            //         }
            //     }
            //     if (check) {
            //         throw '发货通知单号为['+item.shipping_advice_id+']的客户贸易条款填写不正确;'
            //     }
            // }
            if (scpStrIsNullOrEmpty(line.ac_set)){
                throw '发货通知单号为['+item.shipping_advice_id+']的账套为空;'
            }else{
                var check_list = common.arrayList();
                if (!check_map.ac_set) {
                    check_map.ac_set = $.queryService.select("erp_id").findAll("code");
                }
                check_list = check_map.ac_set;
                var check = true;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].code == line.ac_set) {
                        check = false;
                        break;
                    }
                }
                if (check) {
                    throw '发货通知单号为['+item.shipping_advice_id+']账套填写不正确;'
                }
            }
            // 账套匹配BU
            if (!check_map.bu) {
                var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",line.ac_set).findAll();
                if (bu_check_list.size() > 0) {
                    var bu_check_map = common.hashMap();
                    bu_check_map.put(line.ac_set,bu_check_list[0].sou1)
                    check_map.bu = bu_check_map
                }else {
                    throw '根据发货通知单号为['+item.shipping_advice_id+']的账套查询不到BU基础数据，请联系业务人员处理;'
                }
            }else {
                if (!check_map.bu.get(line.ac_set)) {
                    var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",line.ac_set).findAll();
                    if (bu_check_list.size() > 0) {
                        check_map.bu.put(line.ac_set,bu_check_list[0].sou1)
                    }else {
                        throw '根据发货通知单号为['+item.shipping_advice_id+']的账套查询不到BU基础数据，请联系业务人员处理;'
                    }
                }
            }
            line.bu = check_map.bu.get(line.ac_set);

            if (scpStrIsNullOrEmpty(line.qty)){
                throw '发货通知单号为['+item.shipping_advice_id+']的数量为空;'
            }if (scpStrIsNullOrEmpty(line.type)){
                throw '发货通知单号为['+item.shipping_advice_id+']的产品为空;'
            }else{
                //产品货物类型为组件时,功率不能为空
                var check_list =check_map.type = $.queryService.select("item_query").eq("packaged_item_xid",line.type).findAll("item__attribute1");
                if (check_list.length<=0) {
                    throw '发货通知单号为['+item.shipping_advice_id+']产品填写不正确;'
                }/*else if(check_list[0].item__attribute1=='组件'&&scpStrIsNullOrEmpty(line.power)){
                    throw  '发货通知单号为['+item.shipping_advice_id+']产品货物类型为组件时功率不能为空或为0!'
                }*/
                if(scpStrIsNullOrEmpty(line.power)){
                    throw  '发货通知单号为['+item.shipping_advice_id+']产品货物类型为组件时功率不能为空或为0!'
                }
                if (check_list[0].item__attribute1=='靠架'){
                    line.gpi_no=item.pi_no
                }
                //计算总功率
                if (i == 0) {
                    if (!scpStrIsNullOrEmpty(line.power)) {
                        item.power = (line.qty * line.power);
                        item.total_mw = (line.qty * line.power)/1000000;
                        logmsg("=========1=========" + item.power);
                    }else {
                        item.power = 0;
                        item.total_mw = 0;
                        logmsg("=========2=========" + item.power);
                    }
                }else {
                    if (!scpStrIsNullOrEmpty(line.power)) {
                        item.power = item.power + line.qty * line.power;
                        item.total_mw = item.total_mw + (line.qty * line.power)/1000000;
                        logmsg("=========3=========" + item.power);
                    }
                }
                logmsg("==========item.power========" + item.power);
                logmsg("==========item.total_mw========" + item.total_mw);
                logmsg("==========line.qty========" + line.qty);
                logmsg("==========line.power========" + line.power);
                logmsg("==========line.qty * line.power========" + (line.qty * line.power));
            }
            if (scpStrIsNullOrEmpty(line.gpi_no)){
                throw '发货通知单号为['+item.shipping_advice_id+']的gpi_no为空;'
            }
            //如果每托片数和托数不为空且大于0，则未发放托数(unreleased_pallets)默认值=托数，已发放托数(released_pallets)默认值=0；否则两个字段默认值都=0
            if (!scpStrIsNullOrEmpty(line.pallets)&&!scpStrIsNullOrEmpty(line.qty_per_pallet)&&line.pallets>0&&line.qty_per_pallet>0){
                line.unreleased_pallets=line.pallets
                line.released_pallets=0
            }else{
                line.unreleased_pallets=0
                line.released_pallets=0
            }
            //港口校验
            if (!_isNullOrEmpty(line.port)) {
                if (!check_map.port) {
                    var port_check_list = $.queryService.select("location").eq("location_xid",line.port).findAll();
                    if (port_check_list.size() <= 0) {
                        throw '根据发货通知单号为['+item.shipping_advice_id+']的港口，查不到运输点基础数据，请联系业务人员处理;'
                    }else {
                        check_map.port = port_check_list;
                    }
                }

                var check_list = check_map.port;
                var check = true;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].location_xid == line.port) {
                        line.destination_port_gid = check_list[j].location_gid;
                        check = false;
                        break;
                    }
                }
                if (check) {
                    var port_check_list = $.queryService.select("location").eq("location_xid",line.port).findAll();
                    if (port_check_list.size() <= 0) {
                        throw '根据发货通知单号为['+item.shipping_advice_id+']的港口，查不到运输点基础数据，请联系业务人员处理;'
                    }else {
                        check_map.port.addAll(port_check_list);
                        line.destination_port_gid = port_check_list[0].location_gid;
                    }
                }
            }
            logmsg("========line.port=======" + line.port);
            logmsg("========line.destination_port_gid=======" + line.destination_port_gid);
            var dest_location_gid=""
            if (item.sales_area=='CHN' || item.sales_area=='CHINA'){
                if (common.isNullOrEmpty(line.consignee) || common.isNullOrEmpty(line.contact) || common.isNullOrEmpty(line.receiving_province)
                    || common.isNullOrEmpty(line.receiving_city) || common.isNullOrEmpty(line.destination)){
                    throw  "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！"
                }
                /*if (!_isNullOrEmpty(line.receiving_province)) {
                    if (line.receiving_province.length >= 6) {
                        throw '收货省份过长'
                    }
                }*/
                dest_location_gid= common.get_dest_location_gid_inland($,line.consignee,line.contact,line.destination,item.customer,line.receiving_province,line.receiving_city,item.channel)
            }else{
                //if (line.inco_term=="DDP" || line.inco_term=="DAP" || line.inco_term=="FOB")
                if (line.inco_term=="DDP" || line.inco_term=="DAP"){
                    /*if (!_isNullOrEmpty(line.receiving_province)) {
                        if (line.receiving_province.length >= 6) {
                            throw '收货省份过长'
                        }
                    }*/
                    dest_location_gid= common.get_dest_location_gid($,line.consignee,line.contact,line.destination,item.customer,line.receiving_province,line.receiving_city)
                }else{
                    //贸易条款不在上面三种的，直接取目的港的值
                    dest_location_gid=line.destination_port_gid
                }
            }
            line.dest_location_gid=dest_location_gid
            //判断订单类型
            // var line=item.lines[0]
            if (item.sales_area=='CHN' || item.sales_area=='CHINA'){
                item.order_type='国内'+sp_type
            }else{
                item.order_type='海外'+sp_type
            }
            if(item.order_type=="国内组件"&&scpStrIsNullOrEmpty(line.current_grading)){
                throw '发货通知单号为['+item.shipping_advice_id+']国内组件电流分档不能为空'
            }
        }
        //2023.10.30去除最大车型校验
        /*if (!scpStrIsNullOrEmpty(line.max_model)){
            var check_list = common.arrayList();
            if (!check_map.max_model) {
                // check_map里没有最大车型
                check_map.max_model = $.queryService.select("equipment_group").findAll("equipment_group_xid");
            }
            check_list = check_map.max_model;
            var check = true;
            for (var j = 0; j < check_list.length; j++) {
                if (check_list[j].equipment_group_xid == line.max_model) {
                    check = false;
                    break;
                }
            }
            if (check) {
                throw '发货通知单号为['+item.shipping_advice_id+']最大车型填写不正确;'
            }
        }*/
        /*if (!scpStrIsNullOrEmpty(line.fob_forwarder)){
            var check_list = common.arrayList();
            if (!check_map.fob_forwarder) {
                // check_map里没有销售类型数据
                check_map.fob_forwarder = $.queryService.select("fobServprovQuery").findAll("loc__location_xid");
            }
            check_list = check_map.fob_forwarder;
            var check = true;
            for (var j = 0; j < check_list.length; j++) {
                if (check_list[j].loc__location_xid == line.fob_forwarder) {
                    check = false;
                    break;
                }
            }
            if (check) {
                throw '发货通知单号为['+item.shipping_advice_id+']FOB填写不正确;'
            }
        }*/
        //判断托盘数、每托片数和单拖剩余片数
        /*if ((line.qty_per_pallet * line.pallets)<line.qty){
            //如果托盘数*每托片数 < qty 则报错
            throw  '发货通知单号为['+item.shipping_advice_id+']托盘数和每托片数之积不能小于Qty！'
        }else{
            line.single_left_piece=(line.qty_per_pallet * line.pallets)-line.qty
            if (line.single_left_piece<0){
                throw '发货通知单号为['+item.shipping_advice_id+']单托剩余片数必须大于0'
            }else if(line.single_left_piece>=line.qty_per_pallet){
                throw '发货通知单号为['+item.shipping_advice_id+']单托剩余片数必须小于每托片数'
            }
        }*/
        /*if(scpStrIsNullOrEmpty(line.qty_per_pallet)){
            if (!scpStrIsNullOrEmpty(line.pallets)){
               throw  '托盘数不为空,每托片数也不能为空!'
            }
        }else{
            if (scpStrIsNullOrEmpty(line.pallets)){
                throw  '每托片数不为空,推盘数也不能为空!'
            }else{
                //每托片数和托盘数都有值时,对值校验
                if (line.qty_per_pallet<=0 || line.pallets<=0){
                    throw  '每托片数/推盘数必须大于0!'
                }else if(line.qty<=(line.qty_per_pallet*(line.pallets-1))){
                   throw 'Qty的值必须大于每托片数*(托盘数-1);'
                }
                //每托剩余片数赋值
                line.single_left_piece=(parseInt(line.qty)/parseInt(line.qty_per_pallet))
            }
        }*/
        if(!common.isNullOrEmpty(line.destination) && line.destination.length()>130){
            throw '发货通知单号为['+item.shipping_advice_id+']的收货详细地址长度最多130个字'
        }
    }
    if(scpStrIsNullOrEmpty(item.log_work_group)){
        throw '发货通知id为'+item.shipping_advice_id+'物流工作组为空;'
    }else{
        var check_list = common.arrayList();
        if (!check_map.base_query) {
            //check_map里没有工作组数据
            check_map.base_query = $.queryService.select("basequery").eq("query_type","WORK_GROUP").findAll("des");
        }
        check_list = check_map.base_query;
        var check= true;
        for (var j = 0; j < check_list.length; j++) {
            if (check_list[j].des == item.log_work_group) {
                check = false;
                break;
            }
        }
        if (check) {
            throw '发货通知id为'+item.shipping_advice_id+'物流工作组填写不正确;'
        }
    }
    if (scpStrIsNullOrEmpty(item.plan_release_date) && item.order_type.indexOf("国内")>=0){
        throw '计划放货日期为空;'
    }
}
//校验发货通知内部SO接口参数
common.check_delivery_advive_inner_so_params=function($,sync_identifier,shipping_advice_id,item,shipping_advice_lines,check_map){
    if (scpStrIsNullOrEmpty(sync_identifier)){
        throw '通知标识为空;'
    }
    if (scpStrIsNullOrEmpty(shipping_advice_id)){
        throw '发货通知单号;'
    }
    var total_qty_check = shipping_advice_lines.get(0).get("total_qty");
    total_qty_check = _isNullOrEmpty(total_qty_check) ? total_qty_check : total_qty_check.toString().replaceAll("\"", "");
    // var ctr_check = shipping_advice_lines.get(0).get("ctr");
    // ctr_check = _isNullOrEmpty(ctr_check) ? ctr_check : ctr_check.toString().replaceAll("\"", "");
    for (var i = 0; i < shipping_advice_lines.size(); i++) {
        var line=shipping_advice_lines.get(i);

        var shipping_advice_line_id = line.get("shipping_advice_line_id");
        var lot_line_id = line.get("lot_line_id");
        var so = line.get("so");
        var so_line_no = line.get("so_line_no");
        var inco_term = line.get("inco_term");
        var customer_inco_term = line.get("customer_inco_term");
        var lot_no = line.get("lot_no");
        var reservoir_area = line.get("reservoir_area");
        var reservoir_area_code = line.get("reservoir_area_code");
        var warehouse_id = line.get("warehouse_id");
        var warehouse_name = line.get("warehouse_name");
        var ac_set = line.get("ac_set");
        var gpi_no = line.get("gpi_no");
        var qty = line.get("qty");
        var total_qty = line.get("total_qty");
        var free_qty = line.get("free_qty");
        var type = line.get("type");
        var power = line.get("power");
        var current_grading = line.get("current_grading");
        var lineSyncIdentifier = line.get("lineSyncIdentifier");

        shipping_advice_line_id = _isNullOrEmpty(shipping_advice_line_id) ? shipping_advice_line_id : shipping_advice_line_id.toString().replaceAll("\"", "");
        lot_line_id = _isNullOrEmpty(lot_line_id) ? lot_line_id : lot_line_id.toString().replaceAll("\"", "");
        so = _isNullOrEmpty(so) ? so : so.toString().replaceAll("\"", "");
        so_line_no = _isNullOrEmpty(so_line_no) ? so_line_no : so_line_no.toString().replaceAll("\"", "");
        inco_term = _isNullOrEmpty(inco_term) ? inco_term : inco_term.toString().replaceAll("\"", "");
        customer_inco_term = _isNullOrEmpty(customer_inco_term) ? customer_inco_term : customer_inco_term.toString().replaceAll("\"", "");
        lot_no = _isNullOrEmpty(lot_no) ? lot_no : lot_no.toString().replaceAll("\"", "");
        reservoir_area = _isNullOrEmpty(reservoir_area) ? reservoir_area : reservoir_area.toString().replaceAll("\"", "");
        reservoir_area_code = _isNullOrEmpty(reservoir_area_code) ? reservoir_area_code : reservoir_area_code.toString().replaceAll("\"", "");
        warehouse_id = _isNullOrEmpty(warehouse_id) ? warehouse_id : warehouse_id.toString().replaceAll("\"", "");
        warehouse_name = _isNullOrEmpty(warehouse_name) ? warehouse_name : warehouse_name.toString().replaceAll("\"", "");
        ac_set = _isNullOrEmpty(ac_set) ? ac_set : ac_set.toString().replaceAll("\"", "");
        gpi_no = _isNullOrEmpty(gpi_no) ? gpi_no : gpi_no.toString().replaceAll("\"", "");
        qty = _isNullOrEmpty(qty) ? qty : qty.toString().replaceAll("\"", "");
        total_qty = _isNullOrEmpty(total_qty) ? total_qty : total_qty.toString().replaceAll("\"", "");
        free_qty = _isNullOrEmpty(free_qty) ? free_qty : free_qty.toString().replaceAll("\"", "");
        type = _isNullOrEmpty(type) ? type : type.toString().replaceAll("\"", "");
        power = _isNullOrEmpty(power) ? power : power.toString().replaceAll("\"", "");
        current_grading = _isNullOrEmpty(current_grading) ? current_grading : current_grading.toString().replaceAll("\"", "");
        lineSyncIdentifier = _isNullOrEmpty(lineSyncIdentifier) ? lineSyncIdentifier : lineSyncIdentifier.toString().replaceAll("\"", "");

        if (lineSyncIdentifier == 'D') {
            continue;
        }

        if (i > 0) {
            if (total_qty_check != total_qty) {
                throw '发货通知单号为['+shipping_advice_id+']的明细数据的总片数不一致'
            }
            // if (ctr_check != ctr) {
            //   throw '发货通知单号为['+shipping_advice_id+']的明细数据的CTR不一致'
            // }
        }
        if (scpStrIsNullOrEmpty(shipping_advice_line_id)){
            throw '发货通知单号为['+shipping_advice_id+']的发货通知行号为空;'
        }
        if (scpStrIsNullOrEmpty(lot_line_id)){
            throw '发货通知单号为['+shipping_advice_id+']的柜信息行号为空;'
        }
        // if (scpStrIsNullOrEmpty(so)){
        //     throw '发货通知单号为['+shipping_advice_id+']的内部so为空;'
        // }
        // if (scpStrIsNullOrEmpty(so_line_no)){
        //     throw '发货通知单号为['+shipping_advice_id+']的内部so行号为空;'
        // }
        // if (scpStrIsNullOrEmpty(inco_term)){
        //     throw '发货通知单号为['+shipping_advice_id+']的贸易条款为空;'
        // }else{
        //     var check_list = common.arrayList();
        //     if (!check_map.inco_term) {
        //         // check_map里没有贸易条款
        //         check_map.inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
        //     }
        //     check_list = check_map.inco_term;
        //     logmsg("========check_list=======" + check_list)
        //     logmsg("========inco_term=======" + inco_term)
        //     var check= true;
        //     for (var j = 0; j < check_list.length; j++) {
        //         if (check_list[j].inco_term_gid == inco_term) {
        //             check = false;
        //             break;
        //         }
        //     }
        //     if (check) {
        //         throw '发货通知单号为['+shipping_advice_id+']的贸易条款填写不正确;'
        //     }
        // }
        if (_isNullOrEmpty(inco_term) && _isNullOrEmpty(customer_inco_term)) {
            throw '发货通知单号为['+shipping_advice_id+']的贸易条款和客户贸易条款不能同时为空;'
        }else {
            // 贸易条款非空时，校验是否准确
            if (!_isNullOrEmpty(inco_term)) {
                var check_list = common.arrayList();
                if (!check_map.inco_term) {
                    // check_map里没有贸易条款
                    check_map.inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
                }
                check_list = check_map.inco_term;
                var check= true;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].inco_term_gid == inco_term) {
                        check = false;
                        break;
                    }
                }
                if (check) {
                    throw '发货通知单号为['+shipping_advice_id+']的贸易条款填写不正确;'
                }
            }
            // 客户贸易条款非空时，校验是否准确
            if (!_isNullOrEmpty(customer_inco_term)) {
                var check_list = common.arrayList();
                if (!check_map.inco_term) {
                    // check_map里没有贸易条款
                    check_map.inco_term = $.queryService.select("inco_term").findAll("inco_term_gid");
                }
                check_list = check_map.inco_term;
                var check= true;
                for (var j = 0; j < check_list.length; j++) {
                    if (check_list[j].inco_term_gid == customer_inco_term) {
                        check = false;
                        break;
                    }
                }
                if (check) {
                    throw '发货通知单号为['+shipping_advice_id+']的客户贸易条款填写不正确;'
                }
            }
        }
        if (scpStrIsNullOrEmpty(lot_no)){
            throw '发货通知单号为['+shipping_advice_id+']的LotNo为空;'
        }
        if (scpStrIsNullOrEmpty(reservoir_area)){
            // throw '发货通知单号为['+shipping_advice_id+']的库区为空;'
        }else {
            var reservoir_area_check = $.queryService.select("location").eq("location_gid","TRINA."+reservoir_area).findAll();
            if (reservoir_area_check.size() <= 0) {
                throw '根据发货通知单号为['+shipping_advice_id+']的库区['+ reservoir_area +']查不到数据，请联系业务人员处理'
            }
        }
        if (scpStrIsNullOrEmpty(reservoir_area_code)){
            throw '发货通知单号为['+shipping_advice_id+']的库区编码为空;'
        }
        /*if (scpStrIsNullOrEmpty(warehouse_id)){
            throw '发货通知单号为['+shipping_advice_id+']的仓库编码为空;'
        }
        if (scpStrIsNullOrEmpty(warehouse_name)){
            throw '发货通知单号为['+shipping_advice_id+']的仓库名称为空;'
        }*/
        if (scpStrIsNullOrEmpty(ac_set)){
            throw '发货通知单号为['+shipping_advice_id+']的账套为空;'
        }else{
            var check_list = common.arrayList();
            if (!check_map.ac_set) {
                check_map.ac_set = $.queryService.select("erp_id").findAll("code");
            }
            check_list = check_map.ac_set;
            var check = true;
            for (var j = 0; j < check_list.length; j++) {
                if (check_list[j].code == ac_set) {
                    check = false;
                    break;
                }
            }
            if (check) {
                throw '发货通知单号为['+shipping_advice_id+']账套填写不正确;'
            }
        }
        if (scpStrIsNullOrEmpty(gpi_no)){
            throw '发货通知单号为['+shipping_advice_id+']的gpi_no为空;'
        }if (scpStrIsNullOrEmpty(qty)){
            throw '发货通知单号为['+shipping_advice_id+']的数量为空;'
        }if (scpStrIsNullOrEmpty(type)){
            throw '发货通知单号为['+shipping_advice_id+']的产品为空;'
        }else{
            //产品货物类型为组件时,功率不能为空
            var check_list = check_map.type = $.queryService.select("item_query").eq("packaged_item_xid",type).findAll("item__attribute1");
            if (check_list.length<=0) {
                throw '发货通知单号为['+shipping_advice_id+']产品填写不正确;'
            }else if(check_list[0].item__attribute1=='组件'&&scpStrIsNullOrEmpty(power)){
                throw  '发货通知单号为['+shipping_advice_id+']产品货物类型为组件时功率不能为空或为0!'
            }
        }
        //判断订单类型
        var check_order_type = item.order_type;
        if (_isNullOrEmpty(check_order_type) && i == 0) {
            var list= $.queryService.select("item_query").eq("packaged_item_xid",type).findAll("item__attribute1")
            if (item.region=='CHN'){
                if (list.length>0&&list[0].item__attribute1=="组件"){
                    item.order_type="国内组件"
                }else{
                    item.order_type="国内料件"
                }
            }else{
                if (list.length>0&&list[0].item__attribute1=="组件"){
                    item.order_type="海外组件"
                }else{
                    item.order_type="海外料件"
                }
            }
        }
        if(item.order_type=="国内组件"&&scpStrIsNullOrEmpty(current_grading)){
            throw '发货通知单号为['+shipping_advice_id+']国内组件电流分档不能为空'
        }
    }
}
//发货计划导入功能
actions.delivery_plan_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var message='';
    var insert_map=common.hashMap()
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header
        row.delivery_plan_xid=$.businessNumberService.generateByCode("delivery_plan_xid");
        //判断是否已存在
        var list=$.queryService.select("delivery_plan").eq("delivery_plan_xid",row.delivery_plan_xid).findAll()
        if (list.length>0){
            //已存在
            message+='第'+(i+1)+'行发货计划id为'+row.delivery_plan_xid+'的数据已存在,不能重复导入;'
        }else {
            //执行新增
            try {
                insert_map.put("header",row)
                $.queryService.insert("delivery_plan_query", insert_map)
            } catch (e) {
                //message+='第'+(i+1)+'行发货计划id为'+row.delivery_plan_xid+'的计划'+e
                message+='第'+(i+1)+'行发货计划'+e
            }
        }
    }
    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}

//发货通知导入功能
actions.shipping_advice_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var line;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        row.shipping_advice_xid=$.businessNumberService.generateByCode("shipping_advice_xid");
        line=rows[i].line.rows //明细数据
        // 2023-01-17 gaoyang 校验前记录明细行数
        var _row_nums = null;
        for (var j = 0; j < line.length; j++) {
            if (!_isNullOrEmpty(line[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (line[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (line[j]._row_num + 1);
                }
            }
        }
        //处理头region和合同PI不赋值的问题
        row.region=line[0].region
        row.pi_number=line[0].gpi_no
        //判断是否已存在
        var list=$.queryService.select("shipping_advice_query").eq("shipping_advice_xid",row.shipping_advice_xid).findAll()
        if (list.length>0){
            //已存在
            message+='第'+ _row_nums + '发货通知单号为'+row.shipping_advice_xid+'的数据已存在,不能重复导入;'
        }else {
            //执行新增
            try {
                insert_map.put("header",row)
                var line_map=common.hashMap()
                line_map.put("rows",line)
                insert_map.put("line",line_map)
                $.queryService.insert("shipping_advice_query", insert_map)
            } catch (e) {
                // logmsg("=======e====" + e);
                // logmsg("=======e1====" + e.msg);
                // logmsg("=======e2====" + e._row_num);
                // message+='第'+(i+1)+'条发货通知单号为'+row.shipping_advice_xid+'的发货通知'+e;
                if (!_isNullOrEmpty(e._row_num)) {
                    //message+='第'+(e._row_num)+'行发货通知单号为'+row.shipping_advice_xid+'的发货通知'+e.msg;
                    message+='第'+(e._row_num)+'行发货通知'+e.msg;
                }else {
                    message+='发货通知单号为'+row.shipping_advice_xid+'的发货通知'+e;
                }
            }
        }
    }
    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}


//按钮触发报关信息同步
actions.customs_declaration_info_sync = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var error_message=''
    var remark=request.body.aux.remark
    rows.forEach(function (row) {
        var list=common.arrayList()
        //校验必填项
        var necessary=check_customs_declaration_info(row)
        var flag=true
        if (!common.isNullOrEmpty(necessary)){
            error_message+=necessary
            flag=false
        }
        //校验是否有运单并且生成费用
        var shipment_list=$.queryService.select("shipment").eq("order_base_gid",row.order_base_gid).findAll();
        if(shipment_list.length<=0){
            //throw '基础订单ID为'+row.order_base_xid+'的订单未生成运单,不能同步报关信息;'
            error_message+='基础订单ID为'+row.order_base_xid+'的订单未生成运单,不能同步报关信息;'
            flag=false
        }
        list.add(row)
        try {
            if (flag){
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                //调用报关信息同步接口
                var result=adapterProtocolService.outputs(null, "blInformationSync", list);
                if(JSON.parse(result).Success==false){
                    //throw JSON.parse(result).ErrorMessage.replaceAll("\\s*","")
                    var message=JSON.parse(result).ErrorMessage.replaceAll("\\s*","")
                    if (message.indexOf("订舱号已存在")>0){

                    }else{
                        error_message+=JSON.parse(result).ErrorMessage.replaceAll("\\s*","")
                        //报关同步成功可以发送邮件
                        var updateMjtPanel=common.hashMap()
                        updateMjtPanel.put("total_count",row.total_count)
                        updateMjtPanel.put("total_weight",row.total_weight)
                        updateMjtPanel.put("jmt_file",row.jmt_file)
                        updateMjtPanel.put("total_volume",row.total_volume)
                        var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
                        logmsg("=====推送cms标识为"+row.push_cms)
                        //common.sendEmailToGuAndWorkGroup($,list,updateMjtPanel,image_code,row.push_cms,false,error_message,null,remark)
                    }
                    logmsg("========row的信息为"+common.toJson(row))

                }else{
                    //报关同步成功可以发送邮件
                    var updateMjtPanel=common.hashMap()
                    updateMjtPanel.put("total_count",row.total_count)
                    updateMjtPanel.put("total_weight",row.total_weight)
                    updateMjtPanel.put("jmt_file",row.jmt_file)
                    updateMjtPanel.put("total_volume",row.total_volume)
                    var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
                    common.sendEmailToGuAndWorkGroup($,list,updateMjtPanel,image_code,row.push_cms,true,null,null,remark)
                }
            }
        } catch (e) {
            //error_message=e.toString().substring(e.toString().indexOf(":")+1)
            error_message+=e.toString()
        }
    })
    logmsg("===========message为"+error_message)
    if (common.isNullOrEmpty(error_message)){
        response.code = "none";
        response.message = "同步成功";
    }else{
        response.message = error_message
        response.messageType = 'error'
    }

}
//校验报关信息同步接口必填字段
function check_customs_declaration_info(row) {
    var error_message=''
    if(common.isNullOrEmpty(row.bl_no)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单提单号为空;'
    }else if(common.isNullOrEmpty(row.servprov_gid)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单承运商为空;'
    }else if(common.isNullOrEmpty(row.early_pickup_date)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单预计提货日期为空;'
    }else if(common.isNullOrEmpty(row.transport_mode)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单运输方式为空;'
    }else if(common.isNullOrEmpty(row.sales_area)){
        error_message='基础订单ID为'+row.order_base_xid+'的订单销售区域为空;'
    }
    return error_message;
}
//点击提单信息回传
actions.loading_bill_return = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var list=common.arrayList()
    rows.forEach(function (row) {
        if (common.isNullOrEmpty(row.bl_no)){
            throw '基础订单id为['+row.order_base_xid+']的提单号为空,不能执行此操作'
        }else if(common.isNullOrEmpty(row.booking_no)){
            throw '基础订单id为['+row.order_base_xid+']的订舱号为空,不能执行此操作'
        }
        list.add(row)
    })
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var errmsg=''
    try {
        //调用提单信息回传接口
        adapterProtocolService.outputs(null, "blInformationReturn", list);
    } catch (e) {
        errmsg=e.toString().substring(e.toString().indexOf(":")+1)
    }
    if (common.isNullOrEmpty(errmsg)){
        response.code = "none";
        response.message = "同步成功";
    }else{
        response.message = errmsg
        response.messageType = 'error'
    }

}


//获取dest_location_gid(入参包含收货联系人contacts、收货联系电话tel、收货详细地址detail_address,客户名称customer,省份province,城市city)
common.get_dest_location_gid=function($,contacts,tel,detail_address,customer,province,city){
    /*var sql="select location_gid,location_xid,IS_ACTIVE from location where attribute2='"+contacts+"'"+" and attribute3='"+tel+"'"+" and description='"+detail_address+"'";
    var list=$.jdbcTemplate.queryForList(sql);*/
    // 23-02-25 gaoyang customer去除特殊字符/截取15位字符
    if (common.isNull(customer)!="") {
        customer = (common.excludeSpecial(customer)).substring(0,15);
    }
    var list=$.queryService.select("location")
    /*if (common.isNullOrEmpty(contacts) && common.isNullOrEmpty(tel) && common.isNullOrEmpty(detail_address)) {
      throw '收货人、联系方式、详细地址不能同时为空'
    }*/
    if (common.isNullOrEmpty(contacts)){
        list.isNull("attribute2")
    }else{
        list.eq("attribute2",contacts)
    }
    if (common.isNullOrEmpty(tel)){
        list.isNull("attribute3")
    }else{
        list.eq("attribute3",tel)
    }
    if (common.isNullOrEmpty(detail_address)){
        list.isNull("description")
    }else{
        list.eq("description",detail_address)
    }
    /*if (!common.isNullOrEmpty(contacts)){
    //     list.isNull("attribute2")
    // }else{
        list.eq("attribute2",contacts)
    }*/
    /*if (!common.isNullOrEmpty(tel)){
    //     list.isNull("attribute3")
    // }else{
        list.eq("attribute3",tel)
    }*/
    /*if (!common.isNullOrEmpty(detail_address)){
    //     list.isNull("description")
    // }else{
        list.eq("description",detail_address)
    }*/
    list=list.findAll("location_gid","location_xid","is_active")
    var update_list=common.arrayList()
    var return_gid=""
    if (list.length==1){
        logmsg("length============1" + list.length)
        //如果匹配出一条数据，则直接返回目的地gid
        return_gid=list[0].location_gid
        //如果IS_ACTIVE字段不为Y则更新为Y
        if(list[0].is_active!='Y'){
            list[0].is_active='Y'
            update_list.add(list[0])
        }
    }else if(list.length>1){
        logmsg("length===========>1" + list.length)
        //如果匹配出多条数据，根据查询到的数据，用location_xid匹配发货通知头上的客户字段，有则直接使用
        for (var i = 0; i < list.length; i++) {
            var item=list[i];
            if(item.location_xid.indexOf(customer)>=0){
                return_gid=item.location_gid
                if(item.is_active!='Y'){
                    item.is_active='Y'
                    update_list.add(item)
                }
                break;
            }
            if (_isNullOrEmpty(return_gid)){
                //没有匹配到数据
                /*var insert_map=common.hashMap()
                var location_xid=common.isNullOrEmpty(city)?(common.isNullOrEmpty(contacts)?customer:customer+"_"+contacts):customer+"_"+city
                var list=$.queryService.select("location").eq("location_xid",location_xid).findAll()
                if (list.length>0){
                    location_xid=(location_xid.length()>25?location_xid.substring(0,25):location_xid)+$.businessNumberService.generateByCode("location_xid_seq");
                }
                //构造插入map
                insert_map.put("location_gid","TRINA."+location_xid)
                insert_map.put("location_xid",location_xid)
                insert_map.put("location_name",location_xid)
                insert_map.put("attribute2",common.isNullOrEmpty(contacts)?null:contacts)
                insert_map.put("attribute3",common.isNullOrEmpty(tel)?null:tel)
                insert_map.put("description",common.isNullOrEmpty(detail_address)?null:detail_address)
                insert_map.put("province_code",common.isNullOrEmpty(province)?null:province)
                insert_map.put("province",common.isNullOrEmpty(province)?null:province)
                insert_map.put("city",common.isNullOrEmpty(city)?null:city)
                insert_map.put("attribute5",'客商')
                insert_map.put("time_zone_gid",'Asia/Shanghai')
                insert_map.put("is_active",'Y')
                $.queryService.insert("location",insert_map)
                return_gid="TRINA."+location_xid*/
            }
        }
    }else{
        logmsg("length============0" + list.length)
        //没有匹配到数据
        /*var insert_map=common.hashMap()
        var location_xid=common.isNullOrEmpty(city)?(common.isNullOrEmpty(contacts)?customer:customer+"_"+contacts):customer+"_"+city
        var list=$.queryService.select("location").eq("location_xid",location_xid).findAll()
        if (list.length>0){
            location_xid=(location_xid.length()>25?location_xid.substring(0,25):location_xid)+$.businessNumberService.generateByCode("location_xid_seq");
        }
        //构造插入map
        insert_map.put("location_gid","TRINA."+location_xid)
        insert_map.put("location_xid",location_xid)
        insert_map.put("location_name",location_xid)
        insert_map.put("attribute2",common.isNullOrEmpty(contacts)?null:contacts)
        insert_map.put("attribute3",common.isNullOrEmpty(tel)?null:tel)
        insert_map.put("description",common.isNullOrEmpty(detail_address)?null:detail_address)
        insert_map.put("province_code",common.isNullOrEmpty(province)?null:province)
        insert_map.put("province",common.isNullOrEmpty(province)?null:province)
        insert_map.put("city",common.isNullOrEmpty(city)?null:city)
        insert_map.put("attribute5",'客商')
        insert_map.put("country_code3_gid",'CN')
        insert_map.put("attribute10",'CN')
        insert_map.put("time_zone_gid",'Asia/Shanghai')
        insert_map.put("is_active",'Y')
        insert_map.put("zone4",'GLOBAL')
        $.queryService.insert("location",insert_map)
        return_gid="TRINA."+location_xid

        var location_role_profile_sql = "INSERT INTO location_role_profile "
            +"(location_gid,"
            +" LOCATION_ROLE_GID,"
            +" DOMAIN_NAME,"
            +" INSERT_USER,"
            +" INSERT_DATE)"
          +" VALUES"
            +"('"+ return_gid +"',"
            +" 'SHIPFROM/SHIPTO',"
            +" 'TRINA',"
            +" 'TRINA.PC',"
            +" SYSDATE-1/3)"
        logmsg("location_role_profile_sql==========" + location_role_profile_sql);
        $.queryService.jdbcTemplate.update(location_role_profile_sql);*/
    }
    //如果IS_ACTIVE字段不为Y则更新为Y
    if(update_list.length>1){
        $.queryService.batchUpdate("location", update_list,"IS_ACTIVE")
    }else if (update_list.length == 1) {
        $.queryService.createUpdate("location").eq("location_gid",update_list[0].location_gid).set("is_active","Y").update();
    }
    return return_gid

}
function splicingNullStrToSql(str) {
    if (scpStrIsNullOrEmpty(str)) {
        return " null";
    }else {
        return " '"+ str +"'";
    }
}
//集成到添加运力添加的反馈按钮
actions.add_cotainer_delivery_plan_feedback = function($,namespace, request, response) {
    var error_message=''
    var aux = request.body.aux;
    var testData = aux.testData;  //运力信息
    var update_list=common.arrayList()
    if(aux.type=='page'){
        var row = aux.rows   //page页的发货计划
    }else{
        var row = aux.rows[0];  //勾选的发货计划
    }
    $.queryService.delete("delivery_plan_containers").eq("delivery_plan_gid", row.delivery_plan_gid).execute()
    var delivery_plan_containers_list= $.queryService.select("delivery_plan_containers").eq("delivery_plan_gid",row.delivery_plan_gid).findAll()
    delivery_plan_containers_list=testData.rows
    delivery_plan_containers_list.forEach(function (item) {
        item.put("delivery_plan_gid",row.delivery_plan_gid)
    })
    $.queryService.batchInsert("delivery_plan_containers", delivery_plan_containers_list)
    //查询运力信息
    var plan_container_lilst=$.queryService.select("delivery_plan_containers").eq("delivery_plan_gid",row.delivery_plan_gid).findAll()
    if (plan_container_lilst.length>0){
        var item=$.queryService.select("delivery_plan").eq("delivery_plan_gid",row.delivery_plan_gid).findAll()[0]
        if (item.form_status=='delete'){
            error_message+='发货计划['+row.delivery_plan_xid+"]为已作废状态,不能反馈;"
        }else{
            //更新状态为已反馈
            item.put("form_status","feedback")
            update_list.add(item)
        }
    }else{
        error_message+='请先维护发货计划为['+row.delivery_plan_xid+"]的运力信息;"
    }
    if (common.isNullOrEmpty(error_message)){
        //$.queryService.update("delivery_plan", item,"form_status")
        $.queryService.createUpdate("delivery_plan").eq("delivery_plan_gid",item.delivery_plan_gid).set("form_status","feedback").update()
        //调用反馈接口
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        adapterProtocolService.outputs(null,"logistics_information_feedback", update_list);
        response.code = "none";
        response.message = "反馈成功";
    }else{
        response.message = error_message;
        response.messageType = 'error'
    }

}

//装车计划按钮
actions.loading_plan = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    //调用装车计划接口并生成日志
    common.resolve_loading_plan_result($,rows)
    response.message = "推送成功";
}
//打开更新物流工作组
actions.open_dp_work_group_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    if (rows.length>1){
        rows[0].log_work_group=""
        rows[0]._TX_CODE="I"
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'work_group_data',
        'value': rows[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'work_group_data.showDialog',
        'rawEventData': 'data'
    }))
}
//更新发货计划物流工作组
actions.update_dp_work_group = function($,namespace, request, response) {
    var aux = request.body.aux;
    var log_work_group=aux.work_group_data.log_work_group
    if (common.isNullOrEmpty(log_work_group)){
        throw '物流工作组必填！'
    }
    var rows=aux.rows
    rows.forEach(function (row) {
        row.put("log_work_group",log_work_group)
    })
    $.queryService.batchUpdate("delivery_plan", rows, "log_work_group");
    response.code = "none";
    response.message = "更新成功";
}
//更新发货通知物流工作组
actions.update_sp_work_group = function($,namespace, request, response) {
    var aux = request.body.aux;
    var log_work_group=aux.work_group_data.log_work_group
    if (common.isNullOrEmpty(log_work_group)){
        throw '物流工作组必填！'
    }
    var rows=aux.rows
    rows.forEach(function (row) {
        row.put("log_work_group",log_work_group)
        row.put("is_scp_update","0")
    })
    $.queryService.batchUpdate("shipping_advice", rows, "log_work_group","is_scp_update");
    response.code = "none";
    response.message = "更新成功";
}
//修改订舱货代
actions.update_fob = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    rows.forEach(function (row) {
        row.put("servprov_gid",aux.servprov_gid)
    })
    var ob_gid_list = common.arrayList();

    var user = $.userName;
    var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
    logmsg("============sql++++++"+sql)
    var user_num = $.jdbcTemplate.queryForList(sql);
    // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
    if(user_num.size()>0){
        var user1  = user_num[0].label
    }
    else{
        var user1 = user
    }
    var operate_log_list=common.arrayList()
    // 0、校验
    for (var i = 0; i < rows.length; i++) {
        if (scpStrIsNullOrEmpty(rows[i].transport_mode)) {
            throw '运输方式不能为空';
        }
        if (rows[i].order_type != rows[0].order_type) {
            throw '勾选的数据中订单类型不一致';
        }
        ob_gid_list.add(rows[i].order_base_gid);
        //变更理由拼接
        if(aux.cancel_reason != null && aux.cancel_reason != ""){
            if(rows[i].cancel_reason != null && rows[i].cancel_reason != ""){
                rows[i].cancel_reason = rows[i].cancel_reason+'\n'+user1+":"+aux.cancel_reason
            }else {
                rows[i].cancel_reason = user1+":"+aux.cancel_reason
            }
            $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
                .set("cancel_reason",rows[i].cancel_reason) //取消/变更委托原因
                .update();
        }
        var booking_operate_log=common.hashMap(
            "type","修改订舱货代",
            "order_base_gid",rows[i].order_base_gid,
            "servprov_xid",aux.servprov_xid,
            "servprov_gid","TRINA."+aux.servprov_xid,
            "require_etd",aux.require_etd,
            "require_eta",aux.require_eta,
            "f_eta",aux.f_eta,
            "f_etd",aux.f_etd,
            "destination_port_free_date",aux.destination_port_free_date,
            "booking_remark",aux.booking_remark,
            "cancel_reason",aux.cancel_reason
        )
        operate_log_list.add(booking_operate_log)
    }
    logmsg("===========操作列表为"+common.toJson(operate_log_list))
    if (operate_log_list.length){
        $.queryService.batchInsert("booking_operate_log",operate_log_list)
    }
    // 1、取消订舱--更新货代等信息为空
    $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
        .set("servprov_gid",null)
        .set("servprov_email",null)
        .set("require_etd",null)
        .set("require_eta",null)
        .set("destination_port_free_date",null)
        .set("booking_remark",null)
        .set("booking_commission_date",null)
        .set("booking_status","unbooking")  //未订舱
        .set("current_node",null) //初始状态
        .set("inspection_number",null) //船公司
        .set("bl_no",null) //提单号
        .set("booking_no",null) //订舱号
        .set("m_vsl_voy",null) //船名船次
        .set("f_vsl_voy",null) //驳船船名船次
        .set("etd",null) //预计开船时间
        .set("destination_port_free_date",null) //目的港免箱期
        .set("estimated_pack_time",null) //预计装箱时间
        .set("eta",null) //预计到港时间
        .set("epo",null) //预计开港日期
        .set("epc",null) //预计截港日期
        .set("remark",null) //备注
        .update();

    // 2、取消订舱--插入节点事件
    var insert_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var bl_event_map = common.hashMap();
        bl_event_map.put("bl_event_code","booking_cancel"); //取消订舱委托
        bl_event_map.put("bl_event_code_simple","booking_cancel"); //节点名称
        // bl_event_map.put("business_type","3");  //业务类型
        bl_event_map.put("fob",row.servprov_gid);  //fob
        bl_event_map.put("fob_code",scpStrIsNullOrEmpty(row.servprov_gid)?null:($.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid")[0].location_xid:null));  //fob代码
        bl_event_map.put("order_base_gid",row.order_base_gid); //对应基础订单
        bl_event_map.put("data_source","manual"); //数据来源
        bl_event_map.put("identify",$.userName); //身份验证
        // $.queryService.insert("bl_event",bl_event_map);
        insert_list.add(bl_event_map);
    }
    if (insert_list.length>0){
        $.queryService.batchInsert("bl_event", insert_list);
    }

    // 3、变更订舱信息--更新货代和要求信息及订舱状态
    // $.queryService.createUpdate("order_base").eq("order_base_gid",rows[0].order_base_gid)
    $.queryService.createUpdate("order_base").in("order_base_gid",ob_gid_list)
        .set("servprov_gid",aux.servprov_gid)
        .set("servprov_email",aux.serv_attribute4)
        .set("require_etd",aux.require_etd)
        .set("require_eta",aux.require_eta)
        .set("f_etd",aux.f_etd)
        .set("f_eta",aux.f_eta)
        .set("destination_port_free_date",aux.destination_port_free_date)
        .set("booking_remark",aux.booking_remark)
        .set("booking_commission_date",common.now())
        .set("booking_status","booking_commission")
        .set("current_node","booking_commission")
        .update();
    //调用订舱委托同步接口
    common.build_booking_commission_jsonObject($,rows,aux)

    // 4、变更订舱信息--插入节点事件
    var insert_list1 = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var bl_event_map = common.hashMap();
        bl_event_map.put("bl_event_code","booking_commission"); //发起订舱委托
        bl_event_map.put("bl_event_code_simple","booking_commission"); //节点名称
        bl_event_map.put("eventdate",common.now());  //要求船期
        bl_event_map.put("business_type","3");  //业务类型
        bl_event_map.put("fob",row.servprov_gid);  //fob
        bl_event_map.put("fob_code",scpStrIsNullOrEmpty(row.servprov_gid)?null:($.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.servprov_gid).findAll("location_xid")[0].location_xid:null));  //fob代码
        bl_event_map.put("port_of_departure",row.port_of_load_location_gid);  //起运港
        bl_event_map.put("port_of_load_location_gid",scpStrIsNullOrEmpty(row.port_of_load_location_gid)?null:($.queryService.select("location").eq("location_gid",row.port_of_load_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.port_of_load_location_gid).findAll("location_xid")[0].location_xid:null));  //起运港代码
        bl_event_map.put("destination_port",row.port_of_dis_location_gid);  //目的港
        bl_event_map.put("destination_port_code",scpStrIsNullOrEmpty(row.port_of_dis_location_gid)?null:($.queryService.select("location").eq("location_gid",row.port_of_dis_location_gid).findAll("location_xid").length>0?$.queryService.select("location").eq("location_gid",row.port_of_dis_location_gid).findAll("location_xid")[0].location_xid:null));  //目的港代码
        bl_event_map.put("etd",aux.require_etd);  //预计开船时间
        bl_event_map.put("eta",aux.require_eta);  //预计到港时间
        bl_event_map.put("destination_port_free_date",aux.destination_port_free_date);  //目的港免箱期
        bl_event_map.put("event_received_date",common.now()); //发起订舱委托时间
        bl_event_map.put("remark","货代:"+aux.servprov_xid+";订舱备注:"+aux.booking_remark); //订舱备注
        bl_event_map.put("order_base_gid",row.order_base_gid); //对应基础订单
        bl_event_map.put("data_source","manual"); //数据来源
        bl_event_map.put("identify",$.userName); //身份验证
        // $.queryService.insert("bl_event",bl_event_map);
        insert_list1.add(bl_event_map);
    }
    if (insert_list1.length>0){
        $.queryService.batchInsert("bl_event", insert_list1);
    }

    //5、发送邮件
    // 5.1、构造新货代邮件数据
    if (!_isNullOrEmpty(aux.serv_attribute4)) {
        common.designateServprovCreateEmailFunc($,rows,aux);
    }else {
        throw '选择的承运商未维护邮箱地址'
    }
    // 5.2、构造原货代数据
    // 5.2.1、按货代分组
    var map_by_serv = common.hashMap();
    for (var i = 0; i < rows.length; i++) {
        if (!map_by_serv[rows[i].servprov_gid]) {
            var list1 = common.arrayList();
            list1.add(rows[i])
            map_by_serv[rows[i].servprov_gid] = list1;
        }else {
            map_by_serv[rows[i].servprov_gid].add(rows[i])
        }
    }
    // 5.2.2、分别发送取消邮件
    for (var key in map_by_serv) {
        var map = common.hashMap();
        map_by_serv.get(key)[0].require_etd = _isNullOrEmpty(map_by_serv.get(key)[0].require_etd) ? map_by_serv.get(key)[0].require_etd : common.getDateStr(map_by_serv.get(key)[0].require_etd);
        map_by_serv.get(key)[0].require_eta = _isNullOrEmpty(map_by_serv.get(key)[0].require_eta) ? map_by_serv.get(key)[0].require_eta : common.getDateStr(map_by_serv.get(key)[0].require_eta);
        map.put("servprov_gid",map_by_serv.get(key)[0].servprov_gid);
        map.put("servprov_xid",map_by_serv.get(key)[0].serv__location_xid);
        map.put("serv_attribute4",map_by_serv.get(key)[0].servprov_email);
        map.put("require_etd",map_by_serv.get(key)[0].require_etd);
        map.put("require_eta",map_by_serv.get(key)[0].require_eta);
        map.put("destination_port_free_date",map_by_serv.get(key)[0].destination_port_free_date);
        map.put("booking_remark",map_by_serv.get(key)[0].booking_remark);
        var cancel_reason = aux.cancel_reason;
        common.designateServprovCancelEmailFunc($,map_by_serv.get(key),map,cancel_reason);
    }
    // 3、更新新货代
    $.queryService.batchUpdate("order_base", rows, "servprov_gid");

    response.code = "none";
    response.message = "更新成功";
}
//lwl测试方法
actions.lwl_test = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    /*var testlist=common.arrayList()
    var tracelist=common.arrayList()
    var shipmap=common.hashMap()
    var trace1=common.hashMap()
    var trace2=common.hashMap()
    trace1.put("bl_event_code","empty_committed")
    trace1.put("back_empty_box_time","2021-08-08 12:00:00")
    trace2.put("bl_event_code","out_gate")
    trace2.put("destination_pickup_time","2021-08-28 03:10:00")
    tracelist.add(trace1)
    tracelist.add(trace2)
    shipmap.put("attribute9","3434")
    shipmap.put("order_base_gid",null)
    shipmap.put("shipment_gid","TRINA.S23020600004")
    shipmap.put("current_node","empty_equipment_dispatched")
    shipmap.put("attribute14",null)
    shipmap.put("attribute13",null)
    shipmap.put("attribute11","A094834")
    shipmap.put("attribute10","1")
    shipmap.put("user_defined1_icon_gid","TRINA.BS_CONFIRMED")
    shipmap.put("traceDetails",tracelist)
    testlist.add(shipmap)
    common.sp_update_progress_for_interface($,testlist,"fob_interface")
    response.code = "none";
    response.message = "更新成功";*/
    /*var list=$.queryService.select("order_movement_query").eq("order_release_gid","TRINA.18042300129").findAll()
    throw common.toJson(list)*/
    var i="TCZ-A11043-2304-TSI-02412-10".lastIndexOf("-")
    throw "TCZ-A11043-2304-TSI-02412-10".substring("TCZ-A11043-2304-TSI-02412-10".lastIndexOf("-")+1,"TCZ-A11043-2304-TSI-02412-10".length)
}

//异步执行亿海蓝海运节点更新的方法
tasks.elaneOceanNodeFeedback_task = function ($, taskContext, args) {
    var rows=JSON.parse(args[0])
    logmsg("=======新进程的语句"+common.toJson(rows))
    var eventList = common.arrayList();
    var begin_time = new Date();
    rows.forEach(function(row){
        // 亿海蓝节点数组中为按时间倒序
        // 而节点保存方法中逻辑会按照顺序保存
        // 此处需要将节点顺序反转
        common.arrayListReverse(row.TraceDetails);
        // 根据基础订单号+集装箱号查询运单
        var shipments= $.queryService.select("shipment_interface").eq("order_base_gid", row.RequestId).eq("attribute13", row.ContainerNo).findAll()
        if (shipments.length<=0){
            //基础订单号不行时使用订阅id查询
            var ob_gid_list=$.queryService.select("order_base_query").eq("query_id",row.QueryId).findAll("order_base_gid")
            if(ob_gid_list.length){
                shipments= $.queryService.select("shipment_interface").eq("order_base_gid", ob_gid_list[0].order_base_gid).eq("attribute13", row.ContainerNo).findAll()
            }
        }
        if(shipments.length){
            //组装运单及节点信息
            var fetch_ship_list= common.orderBase2Shipment($, shipments, row);
            fetch_ship_list.forEach(function (fetch) {
                eventList.add(fetch)
            })
        }
    })
    var end_time = new Date();
    logmsg("====转化节点用时"+ (end_time.getTime() - begin_time.getTime()) / 1000)
    logmsg("=========调用节点方法之前的数据"+common.toJson(eventList))
    try {
        // 调用批量更新节点方法
        logmsg("=========调用批量更新节点方法"+common.toJson(eventList))
        common.sp_update_progress_for_interface($, eventList, "follow_interface");
    } catch (e) {
        logmsg("=========调用批量更新节点方法报错为"+e)
    }
}
//校验是否更新订单和导入节点明细
/*
* list:运单的list
* order_base_gid:基础订单号
* bl_event_code:节点代码
* paramname:要更新的基础订单的字段名
* paramvalue:要更新的基础订单的字段值
* event_update_map:节点信息map
* */
common.check_whether_update_order_base=function($,list,order_base_gid,bl_event_code,paramname,paramvalue,event_update_map,sort_map,data_source){
    //获取所有节点的排序信息
    //var sort_map=get_event_sort_all($).get("sort_map")
    //sort_map.put(null,-1)
    //要更新的基础订单
    //var order_base_item=$.queryService.select("order_base").eq("order_base_gid",order_base_gid).find("current_node")
    var order_base_item=common.hashMap()
    logmsg("======基础订单号为"+order_base_gid)
    logmsg("======list为"+common.toJson(list))
    var sql="select current_node from tri_order_base where order_base_gid= '"+order_base_gid+"'";
    var order_base_list=$.getQueryService().getJdbcTemplate().queryForList(sql)
    logmsg("======查到的基础订单为"+common.toJson(order_base_list))
    order_base_item.put("current_node",order_base_list[0].current_node)
    logmsg("======要更新的基础订单为"+common.toJson(order_base_item))
    if(list.length<=0){
        //判断当前基础订单节点是否在需要更新的基础订单之前,是的话才更新
        logmsg("========原节点顺序为"+sort_map.get(order_base_item.current_node))
        logmsg("========要更新的节点顺序为"+sort_map.get(bl_event_code))
        logmsg("========更新结果为"+sort_map.get(order_base_item.current_node) < sort_map.get(bl_event_code))
        if (sort_map.get(order_base_item.current_node) < sort_map.get(bl_event_code)){
            logmsg("========要更新的基础订单号为"+order_base_gid)
            //获取更新开船前的实际开船时间
            //var before_actual_sail_time= $.queryService.select("order_base").eq("order_base_gid",order_base_gid).findAll("actual_sail_time")[0].actual_sail_time
            var actual_sail_sql="select actual_sail_time from tri_order_base where order_base_gid= '"+order_base_gid+"'";
            var before_actual_sail_time_list=$.getQueryService().getJdbcTemplate().queryForList(actual_sail_sql)
            var before_actual_sail_time=before_actual_sail_time_list[0].actual_sail_time
            $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("current_node",bl_event_code).set(paramname,paramvalue).update()
            event_update_map.put("order_base_gid",order_base_gid)
            $.queryService.insert("bl_event",event_update_map);
            // 发送发货通知反馈接口
            common.shipping_advice_transport_feedback_send($,null,order_base_gid,bl_event_code,paramname,paramvalue);
            //开船节点需要同步到cms
            if(bl_event_code=='vessel_departure'){
                logmsg("要更新基础订单的开船节点了")
                var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
                var change_message=""
                logmsg("=========更新前的实际开船时间"+before_actual_sail_time)
                logmsg("=========更新后的实际开船时间"+ob_list[0].actual_sail_time)
                if (common.isNullOrEmpty(before_actual_sail_time) || before_actual_sail_time.toString().substring(0,10)!=common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd").toString()){
                    //原先实际开船时间为空或者要更新的实际开船时间和之前的不同
                    change_message="实际开船时间由"+(common.isNullOrEmpty(before_actual_sail_time)?"空":before_actual_sail_time.toString().substring(0,10))+"更新为"+common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd")
                }
                logmsg("====更改信息为"+change_message)
                var shipping_date_log_map=common.hashMap()
                shipping_date_log_map.put("order_base_gid",order_base_gid)
                if (data_source=='follow_interface'){
                    shipping_date_log_map.put("data_source","elane")
                }else{
                    shipping_date_log_map.put("data_source","progress")
                }
                shipping_date_log_map.put("bl_no",ob_list[0].bl_no)
                shipping_date_log_map.put("booking_no",ob_list[0].booking_no)
                shipping_date_log_map.put("is_atd_update","1")
                shipping_date_log_map.put("atd",ob_list[0].actual_sail_time)
                shipping_date_log_map.put("etd",ob_list[0].etd)
                shipping_date_log_map.put("eta",ob_list[0].eta)
                shipping_date_log_map.put("epo",ob_list[0].epo)
                shipping_date_log_map.put("epc",ob_list[0].epc)
                shipping_date_log_map.put("f_etd",ob_list[0].f_etd)
                shipping_date_log_map.put("f_eta",ob_list[0].f_eta)
                shipping_date_log_map.put("f_atd",ob_list[0].f_atd)
                shipping_date_log_map.put("early_pickup_date",ob_list[0].early_pickup_date)
                shipping_date_log_map.put("f_vsl_voy",ob_list[0].f_vsl_voy)
                shipping_date_log_map.put("m_vsl_voy",ob_list[0].m_vsl_voy)
                shipping_date_log_map.put("change_message",change_message)
                $.queryService.insert("shipping_date_log",shipping_date_log_map)
                logmsg("=====更新记录为"+change_message)
                if(JSON.parse(result).Success){
                    logmsg("====接口调用成功")
                    //接口调用成功,发送邮件
                    var updateMjtPanel=common.hashMap()
                    updateMjtPanel.put("total_count",ob_list[0].total_count)
                    updateMjtPanel.put("total_weight",ob_list[0].total_weight)
                    updateMjtPanel.put("jmt_file",ob_list[0].jmt_file)
                    updateMjtPanel.put("total_volume",ob_list[0].total_volume)
                    var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
                    try {
                        if (!common.isNullOrEmpty(change_message)){
                            //如果更新日志不为空才发送邮件
                            $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("change_message",change_message).update();
                            //common.sendEmailToGuAndWorkGroup($, ob_list, updateMjtPanel, image_code, ob_list[0].push_cms, true, null, '修改船期', null,change_message)
                        }
                    } catch (e) {
                        logmsg("=======更新基础订单开船节点时发送邮件失败:"+e)
                    }
                }
            }
            //到达目的港节点需要同步到CMS
            if(bl_event_code=='vessel_arrival'){
                logmsg("要更新基础订单的到达目的港节点了")
                var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
                logmsg("====接口调用1===="+ob_list)
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
            }
        }

        if (paramname=='actual_arrive_port_time' && !common.isNullOrEmpty(paramvalue) && $.queryService.select("bl_event").eq("order_base_gid",order_base_gid).eq("bl_event_code","vessel_arrival").findAll().length<=0){
            $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set(paramname,paramvalue).update()
            event_update_map.put("order_base_gid",order_base_gid)
            $.queryService.insert("bl_event",event_update_map);
        }

    }else{
        logmsg("========else原节点顺序为"+sort_map.get(order_base_item.current_node))
        var count=0
        logmsg("========count的值为"+count)
        logmsg("========list长度为"+list.length)
        for (var k = 0; k < list.length; k++) {
            logmsg("========sortmap的值为"+sort_map)
            if (sort_map.get(list[k].current_node) >= sort_map.get(bl_event_code)){
                logmsg("========list[k]的节点顺序为"+sort_map.get(list[k].current_node))
                logmsg("========要更新的节点顺序为"+sort_map.get(bl_event_code))
                count++
            }
        }
        logmsg("========count的值最终为"+count)
        //运单的节点都在要更新的节点之后并且当前运单的节点在要更新的节点之前,则更新基础订单节点状态
        logmsg("========原节点顺序为"+sort_map.get(order_base_item.current_node))
        logmsg("========要更新的节点顺序为"+sort_map.get(bl_event_code))
        if (count==list.length && ((sort_map.get(order_base_item.current_node) < sort_map.get(bl_event_code)))){
            logmsg("========要更新的基础订单号为"+order_base_gid)
            //var before_actual_sail_time= $.queryService.select("order_base").eq("order_base_gid",order_base_gid).findAll("actual_sail_time")[0].actual_sail_time
            var actual_sail_sql="select actual_sail_time from tri_order_base where order_base_gid= '"+order_base_gid+"'";
            var before_actual_sail_time_list=$.getQueryService().getJdbcTemplate().queryForList(actual_sail_sql)
            var before_actual_sail_time=before_actual_sail_time_list[0].actual_sail_time
            $.queryService.createUpdate("order_base").eq("order_base_gid", order_base_gid).set("current_node", bl_event_code).set(paramname, paramvalue).update()
            event_update_map.put("order_base_gid", order_base_gid)
            $.queryService.insert("bl_event", event_update_map);
            // 发送发货通知反馈接口
            common.shipping_advice_transport_feedback_send($,null,order_base_gid,bl_event_code,paramname,paramvalue);
            //开船节点需要同步到cms
            if(bl_event_code=='vessel_departure'){
                logmsg("要更新基础订单的开船节点了")
                var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
                var change_message=""
                logmsg("=========更新前的实际开船时间"+before_actual_sail_time)
                logmsg("=========更新后的实际开船时间"+ob_list[0].actual_sail_time)
                if (common.isNullOrEmpty(before_actual_sail_time) || before_actual_sail_time.toString().substring(0,10)!=common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd").toString()){
                    //原先实际开船时间为空或者要更新的实际开船时间和之前的不同
                    change_message="实际开船时间由"+(common.isNullOrEmpty(before_actual_sail_time)?"空":before_actual_sail_time.toString().substring(0,10))+"更新为"+common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd")
                }
                logmsg("====更改信息为"+change_message)
                var shipping_date_log_map=common.hashMap()
                shipping_date_log_map.put("order_base_gid",order_base_gid)
                if (data_source=='follow_interface'){
                    shipping_date_log_map.put("data_source","elane")
                }else{
                    shipping_date_log_map.put("data_source","progress")
                }
                shipping_date_log_map.put("bl_no",ob_list[0].bl_no)
                shipping_date_log_map.put("booking_no",ob_list[0].booking_no)
                shipping_date_log_map.put("is_atd_update","1")
                shipping_date_log_map.put("atd",ob_list[0].actual_sail_time)
                shipping_date_log_map.put("etd",ob_list[0].etd)
                shipping_date_log_map.put("eta",ob_list[0].eta)
                shipping_date_log_map.put("epo",ob_list[0].epo)
                shipping_date_log_map.put("epc",ob_list[0].epc)
                shipping_date_log_map.put("f_etd",ob_list[0].f_etd)
                shipping_date_log_map.put("f_eta",ob_list[0].f_eta)
                shipping_date_log_map.put("f_atd",ob_list[0].f_atd)
                shipping_date_log_map.put("early_pickup_date",ob_list[0].early_pickup_date)
                shipping_date_log_map.put("f_vsl_voy",ob_list[0].f_vsl_voy)
                shipping_date_log_map.put("m_vsl_voy",ob_list[0].m_vsl_voy)
                shipping_date_log_map.put("change_message",change_message)
                $.queryService.insert("shipping_date_log",shipping_date_log_map)
                logmsg("=====更新记录为"+change_message)
                if(JSON.parse(result).Success){
                    logmsg("====接口调用成功")
                    //接口调用成功,发送邮件
                    var updateMjtPanel=common.hashMap()
                    updateMjtPanel.put("total_count",ob_list[0].total_count)
                    updateMjtPanel.put("total_weight",ob_list[0].total_weight)
                    updateMjtPanel.put("jmt_file",ob_list[0].jmt_file)
                    updateMjtPanel.put("total_volume",ob_list[0].total_volume)
                    var image_code=common.isNullOrEmpty(updateMjtPanel.jmt_file)?null:updateMjtPanel.jmt_file.substring(updateMjtPanel.jmt_file.indexOf("=")+1)
                    try {
                        if (!common.isNullOrEmpty(change_message)){
                            //如果更新日志不为空才发送邮件
                            $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("change_message",change_message).update();
                            //common.sendEmailToGuAndWorkGroup($, ob_list, updateMjtPanel, image_code, ob_list[0].push_cms, true, null, '修改船期', null,change_message)
                        }
                    } catch (e) {
                        logmsg("=======更新基础订单开船节点时发送邮件失败:"+e)
                    }
                }
            }
            //到达目的港节点需要同步到CMS
            if(bl_event_code=='vessel_arrival'){
                logmsg("要更新基础订单的到达目的港节点了")
                var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
                logmsg("====接口调用1===="+ob_list)
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
            }
        }

        if (count==list.length && paramname=='actual_arrive_port_time' && !common.isNullOrEmpty(paramvalue) && $.queryService.select("bl_event").eq("order_base_gid",order_base_gid).eq("bl_event_code","vessel_arrival").findAll().length<=0){
            $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set(paramname,paramvalue).update()
            event_update_map.put("order_base_gid",order_base_gid)
            $.queryService.insert("bl_event",event_update_map);
        }
    }
}
//获取仓库信息
actions.get_warehouse_info = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var line_list=$.queryService.select("order_base_line").eq("order_base_gid",row.order_base_gid).findAll("order_base_line_xid","lot_no","order_base_line_gid")
    line_list.forEach(function (line) {
        line.put("pBatch",line.lot_no)
    })
    //调用柜号获取仓库信息接口
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"get_warehouse_info_by_lot", line_list);
    var datas =JSON.parse(result).data
    var interface_log_map = common.hashMap();
    var count=0
    try {
        datas.forEach(function (data) {
            var o_warehouse = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_warehouse) ? null : JSON.parse(data.x_return_mesg).o_warehouse
            var o_whseid = scpStrIsNullOrEmpty(JSON.parse(data.x_return_mesg).o_whseid) ? null : JSON.parse(data.x_return_mesg).o_whseid
            logmsg("==========仓库名称为"+o_warehouse+"===========仓库代码为"+o_whseid)
            if (o_warehouse != null) {
                var o_warehouse_list = o_warehouse.split('-');
                o_warehouse = o_warehouse_list[o_warehouse_list.length-1]
                var location_list = $.queryService.select("location").eq("location_xid", o_warehouse).findAll("location_gid")
                if (location_list.length <= 0) {
                    throw '返回的仓库不正确'
                } else {
                    var list = $.queryService.select("basemodel").eq("query_type", "wms_tms_warehouse").eq("sou1", o_whseid).eq("des", o_warehouse).findAll()
                    var insert_map = common.hashMap()
                    insert_map.put("query_type", "wms_tms_warehouse")
                    insert_map.put("sou1", o_whseid)
                    insert_map.put("des", o_warehouse)
                    if (list.length < 1) {
                        //插入一条新的基础数据
                        $.queryService.insert("basemodel", insert_map)
                    }
                    //更新的基础订单明细字段
                    var order_base_line_gid = line_list[count].order_base_line_gid
                    logmsg("===========基础订单明细id为"+order_base_line_gid)
                    var order_base_line_xid = line_list[count].order_base_line_xid
                    var current_item = $.queryService.select("source_location_query").eq("order_base_line_gid", order_base_line_gid).findAll()
                    var old_map = common.hashMap(
                        "order_base_line_xid", order_base_line_xid,
                        "order_base_xid", current_item[0].ob__order_base_xid,
                        "shipping_advice_xid", current_item[0].sa__shipping_advice_xid,
                        "shipping_advice_line_xid", current_item[0].sal__shipping_advice_line_xid,
                        "before_source_location_gid", current_item[0].source_location_gid,
                        "after_source_location_gid", location_list[0].location_gid
                    )
                    logmsg("===========插入始发地更新表为"+old_map)
                    if (current_item.source_location_gid != location_list[0].location_gid) {
                        $.queryService.insert("source_location_gid_change", old_map)
                    }
                    var update_map = common.hashMap()
                    update_map.put("order_base_line_gid", order_base_line_gid)
                    update_map.put("source_location_gid", location_list[0].location_gid)
                    update_map.put("reservoir_area", o_warehouse)
                    update_map.put("reservoir_area_gid", location_list[0].location_gid)
                    logmsg("===========基础订单明细更新为"+update_map)
                    var scp_deleted=$.queryService.select("order_base_line").eq("order_base_line_gid",order_base_line_gid).findAll("scp_deleted")
                    if (scp_deleted.length && scp_deleted[0].scp_deleted!='Y'){
                        $.queryService.update("order_base_line", update_map, "source_location_gid","reservoir_area","reservoir_area_gid")
                    }
                    //更新运单明细的始发地gid
                    update_map.clear()
                    if (current_item.length>0){
                        current_item.forEach(function (cr) {
                            if (!common.isNullOrEmpty(cr.sl__id)){
                                update_map.put("id", cr.sl__id)
                                update_map.put("source_location_gid", location_list[0].location_gid)
                                var scp_deleted=$.queryService.select("shipment_line").eq("id",cr.sl__id).findAll("scp_deleted")
                                if (scp_deleted.length && scp_deleted[0].scp_deleted!='Y'){
                                    $.queryService.update("shipment_line", update_map, "source_location_gid")
                                }
                            }
                        })
                    }
                    /*if (!common.isNullOrEmpty(current_item[0].sl__id)){
                        update_map.put("id", current_item[0].sl__id)
                        update_map.put("source_location_gid", location_list[0].location_gid)
                        $.queryService.update("shipment_line", update_map, "source_location_gid")
                    }*/
                }
            }
            logmsg("====count为"+count)
            count++
        })
    } catch (e) {
        interface_log_map.put("error_message",e);	//异常信息
    }
    if(JSON.parse(result).bizcode=='10000'){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
    interface_log_map.put("interface_name","根据lot号获取仓库信息接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",common.toJson(line_list));	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
    response.code = "none";
    response.message = "更新成功";
}
//运单查询-查看异常反馈数据--打开panel
actions.exceptionOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var list = $.queryService.select("exception").eq("shipment_gid",row.shipment_gid).findAll();

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'exceptionOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'exceptionOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}

//获取所有节点的顺序
function get_event_sort_all($) {
    var result_map=common.hashMap()
    var sort_map=common.hashMap()
    var label_map=common.hashMap()
    var list=$.queryService.select("choice").eq("category","bl_event_code").findAll("value","seq","label")
    list.forEach(function (item) {
        sort_map.put(item.value,item.seq)
        label_map.put(item.value,item.label)
    })
    result_map.put("sort_map",sort_map)
    result_map.put("label_map",label_map)
    return result_map
}
/*装车计划接口日志生成的方法*/
common.resolve_loading_plan_result=function ($,rows,type) {
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"build_Loading_plan",rows);
    var resultData=common.build_Loading_plan_information($,rows)
    var interface_log_map=common.hashMap()
    /*if(JSON.parse(result).code==200){
        //调用成功
        interface_log_map.put("interface_status","10");	//接口状态-正常
        var datas=JSON.parse(result).data
        datas.forEach(function (data) {
            if (data.code==200 && type!='delete'){
                //更新推送wms标识
                $.queryService.createUpdate("shipment").eq("shipment_gid", "TRINA."+data.shipmentXid)
                    .set("push_wms_flag", "1").update()
            }
        })
    }else{
        //调用失败
        interface_log_map.put("error_message",JSON.parse(result).message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }*/
    var fail_flag=false
    var fail_message=""
    var datas=JSON.parse(result).data
    datas.forEach(function (data) {
        if (data.code==200 && type!='delete'){
            //更新推送wms标识
            $.queryService.createUpdate("shipment").eq("shipment_gid", "TRINA."+data.shipmentXid)
                .set("push_wms_flag", "1").update()
        }
        if (data.code==200 && type=='delete'){
            //更新推送wms标识
            $.queryService.createUpdate("shipment").eq("shipment_gid", "TRINA."+data.shipmentXid)
                .set("push_wms_flag", "0").update()
        }
        if (data.code!=200){
            fail_flag=true
            fail_message+=data.shipmentXid+data.msg
        }
    })
    if (fail_flag){
        interface_log_map.put("error_message",fail_message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }else{
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }
    interface_log_map.put("interface_code","build_Loading_plan");	//接口代码
    interface_log_map.put("interface_name","装车计划同步接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",resultData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("interface_log",interface_log_map);
}
//发货计划-查看修改历史记录--打开panel
actions.changeHistoryOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var list = $.queryService.select("change_history_for_dp").eq("delivery_plan_gid",row.delivery_plan_gid).findAll();

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'changeHistoryOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'changeHistoryOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//箱型箱量信息--打开panel
actions.box_quantity_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var datas=$.queryService.select("box_volume_line").eq("order_base_gid",row.order_base_gid).findAll()
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'box_quantity_data',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'box_quantity_data.showDialog',
        'rawEventData': 'data'
    }))
}

//更新箱型箱量
actions.box_quantity_dataSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var box_quantity_data= aux.box_quantity_data.rows
    var order_base_gid=aux.rows[0].order_base_gid
    //先删除箱型箱量再进行插入
    $.queryService.delete("box_volume_line").eq("order_base_gid",order_base_gid).execute()
    var insert_list=common.arrayList()
    var total_ctr=0
    box_quantity_data.forEach(function (bq) {
        var inser_map=common.hashMap(
            "container_quantity",bq.container_quantity,
            "container_mode",bq.container_mode,
            "order_base_gid",order_base_gid
        )
        total_ctr+=parseInt(bq.container_quantity)
        insert_list.add(inser_map)
    })
    $.queryService.batchInsert("box_volume_line", insert_list)
    //更新到基础订单上
    $.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid).set("ctr", total_ctr).update()
    response.code = "none";
    response.message = "更新成功";
}
//运单查询-修改派车信息--打开panel
actions.open_update_pc_info_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var list = $.queryService.select("shipment_query").eq("shipment_gid",row.shipment_gid).findAll("attribute11","attribute9","attribute10","attribute13","attribute16","empty_container_finish_time","empty_container_address","total_ship_unit_count");

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'update_dispatcher_info',
        'value': list[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'update_dispatcher_info.showDialog',
        'rawEventData': 'data'
    }))
}

//修改派车信息确认
actions.update_dispatcher = function($,namespace,request,response){
    var aux = request.body.aux;
    var update_dispatcher_info=aux.update_dispatcher_info
    var rows=aux.rows
    if (rows[0].attribute_number4!='3'){
        var update_map=common.hashMap(
            "attribute11",update_dispatcher_info.attribute11,
            "attribute9",update_dispatcher_info.attribute9,
            "attribute10",update_dispatcher_info.attribute10,
            "attribute13",update_dispatcher_info.attribute13,
            "attribute16",update_dispatcher_info.attribute16,
            "total_ship_unit_count",update_dispatcher_info.total_ship_unit_count,
            "empty_container_finish_time",update_dispatcher_info.empty_container_finish_time,
            "empty_container_address",update_dispatcher_info.empty_container_address
        )
        /*if (!common.isNullOrEmpty(update_dispatcher_info.attribute11) && _isVehicleNumber(update_dispatcher_info.attribute11)==false){
            throw '车牌号不符合规则,请检查'
        }*/
        var equipments=$.queryService.select("shipment").eq("shipment_gid",rows[0].shipment_gid).findAll("first_equipment_group_gid","total_ship_unit_count")
        //230421 gaoyang 增加派车信息修改记录
        var insert_log_map=common.hashMap(
            "shipment_gid",rows[0].shipment_gid,
            "attribute11",update_dispatcher_info.attribute11,
            "attribute9",update_dispatcher_info.attribute9,
            "attribute10",update_dispatcher_info.attribute10,
            "attribute13",update_dispatcher_info.attribute13,
            "attribute16",update_dispatcher_info.attribute16,
            "total_ship_unit_count",update_dispatcher_info.total_ship_unit_count,
            "empty_container_finish_time",update_dispatcher_info.empty_container_finish_time,
            "empty_container_address",update_dispatcher_info.empty_container_address
        )
        $.queryService.insert("bs_dispatch_change_log",insert_log_map);

        var update = $.queryService.createUpdate("shipment").eq("shipment_gid",rows[0].shipment_gid);
        for (var key in update_map) {
            /*if(!(rows[0].is_outgoing=='1' && (key=='attribute11' || key=='attribute13' || key=='attribute16'))){
                update.set(key,update_map[key]);
            }*/
            if (key=="attribute11"){
                //更新车牌号时更新对应的订单
                var shipment_gid_list_all=common.arrayList()
                shipment_gid_list_all.add(rows[0].shipment_gid)
                common.update_or_attribute19($,shipment_gid_list_all,update_map[key])
            }
            update.set(key,update_map[key]);
        }
        update.update()
        logmsg("=======改之前为"+equipments[0].total_ship_unit_count)
        logmsg("=======改之后为"+update_dispatcher_info.total_ship_unit_count)
        if (equipments.length && equipments[0].first_equipment_group_gid && equipments[0].first_equipment_group_gid.indexOf("按托")>=0 && equipments[0].total_ship_unit_count!=update_dispatcher_info.total_ship_unit_count){
            //车型为按托类型的更新了托盘数重新计算运单费用
            try {
                logmsg("=========运单号为"+rows[0].shipment_gid)
                common.recalculate_shipment_cost($, rows[0].shipment_gid)
            } catch (e) {
                logmsg("===========重新计算运单费用报错"+e)
            }
        }
    }

    var update_list=common.arrayList()
    if (rows[0].attribute_number4=='2'){
        var order_release_gid=$.queryService.select("order_movement").eq("shipment_gid",rows[0].shipment_gid).find()
        var other_shipment_gid=$.queryService.select("order_movement_query").eq("order_release_gid",order_release_gid.order_release_gid).ne("shipment_gid",rows[0].shipment_gid).ne("sm__attribute_number4","4").find()
        if (!common.isNullOrEmpty(other_shipment_gid) && !common.isNullOrEmpty(other_shipment_gid.shipment_gid)){
            var update_total_unit_count_flag=false
            var equipments=$.queryService.select("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid).findAll("first_equipment_group_gid","total_ship_unit_count")
            //更新第二段的运单信息
            var other_list=$.queryService.select("shipment_query").eq("shipment_gid",other_shipment_gid.shipment_gid).findAll("is_outgoing")
            var update = $.queryService.createUpdate("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid);
            for (var key in update_map) {
                if (!common.isNullOrEmpty(update_map[key])){
                    /*if(!(other_list[0].is_outgoing=='1' && (key=='attribute11' || key=='attribute13' || key=='attribute16'))){
                        update.set(key,update_map[key]);
                    }*/
                    if (key=="total_ship_unit_count" && update_map[key].toString()!=(equipments[0].total_ship_unit_count==null?0:equipments[0].total_ship_unit_count.toString())){
                        update_total_unit_count_flag=true
                    }
                    update.set(key,update_map[key]);
                }
            }
            update.update()
            logmsg("=======水运段改之前为"+equipments[0].total_ship_unit_count)
            logmsg("=======水运段改之后为"+update_dispatcher_info.total_ship_unit_count)
            if (equipments.length && equipments[0].first_equipment_group_gid && equipments[0].first_equipment_group_gid.indexOf("按托")>=0 && update_total_unit_count_flag){
                //车型为按托类型的更新了托盘数重新计算运单费用
                try {
                    logmsg("=========运单号为"+other_shipment_gid.shipment_gid)
                    common.recalculate_shipment_cost($, other_shipment_gid.shipment_gid)
                } catch (e) {
                    logmsg("===========重新计算运单费用报错"+e)
                }
            }
            update_list=$.queryService.select("shipment_query").eq("shipment_gid",other_shipment_gid.shipment_gid).findAll()
        }
    }else if(rows[0].attribute_number4=='1'){
        update_list=$.queryService.select("shipment_query").eq("shipment_gid",rows[0].shipment_gid).findAll()
    }
    try { //调用装车计划接口并生成日志
        if (update_list.length && (update_list[0].attribute_number4=='1' || update_list[0].attribute_number4=='3')){
            common.resolve_loading_plan_result($, update_list)
        }
    } catch (e) {
        logmsg("=======修改派车信息调用装车计划接口报错为"+e)
    }
    //调用公路订阅公共方法
    /*try {
        var dy_list=$.queryService.select("shipment_query").eq("shipment_gid",rows[0].shipment_gid).eq("attribute_number4","1").ne("attribute_number5","3").findAll()
        common.elaneRoadSubscribeCommon($, dy_list)
    } catch (e) {
        logmsg("=======修改派车信息调用订阅接口报错为"+e)
    }*/
    response.code = "none";
    response.message = "更新成功";
}

//运单查询-查看派车信息修改记录--打开panel
actions.bsDispatchChangeLogOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var sql = "select * from tri_bs_dispatch_change_log where shipment_gid = '"+ row.shipment_gid +"' order by insert_date desc";
    var list = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("===========sql===========" + sql)
    logmsg("===========list===========" + list)

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'bsDispatchChangeLogPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'bsDispatchChangeLogPanel.showDialog',
        'rawEventData': 'data'
    }))
}

// 发起订舱委托取消-自动发送邮件给货代和关务
common.designateServprovCancelEmailFunc = function($,rows,aux,cancel_reason){
// function designateServprovCancelEmailFunc($,rows,aux) {
    var require_etd = _isNullOrEmpty(aux.require_etd) ? '' : aux.require_etd;
    var require_eta = _isNullOrEmpty(aux.require_eta) ? '' : aux.require_eta;
    var serv_attribute4 = aux.serv_attribute4;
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

    // var select_sql = "select ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,portofd.location_xid as d_port,obl.order_base_line_xid as order_base_line_xid,obl.lot_no as lot_no,obl.ctr as ctr,obl.type as type,obl.power as power,obl.qty as qty,lsour.location_xid as location_xid,lsour.province_code as province_code,lsour.city as city,lsour.description as description,lsour.attribute2 as attribute2,lsour.attribute3 as attribute3 from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid left join location lsour on obl.source_location_gid = lsour.location_gid where ob.order_base_gid in ("+ ob_gid_str +")";
    var select_sql = "select ob.opi_number,ob.terminal_customer as head_terminal_customer,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,portofd.location_xid as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.terminal_customer,obl.order_base_line_xid as order_base_line_xid,obl.lot_no as lot_no,obl.ctr as ctr,obl.type as type,obl.power as power,obl.qty as qty,lsour.location_xid as location_xid,lsour.province_code as province_code,lsour.city as city,lsour.description as description,lsour.attribute2 as attribute2,lsour.attribute3 as attribute3,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_gid as dest_location_name,ob.early_pickup_date as early_pickup_date ,ob.f_etd as f_etd from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid left join location lsour on obl.source_location_gid = lsour.location_gid where obl.scp_deleted!='Y' and ob.order_base_gid in ("+ ob_gid_str +")";
    logmsg("============select_sql=============" + select_sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_sql);
    data=common.sort_by_gpi($,data)
    var log_work_group_list = new java.util.HashSet();
    var work_group_list = new java.util.HashSet();
    if (data.size() <= 0) {
        select_sql="select ob.region,ob.opi_number,ob.terminal_customer as head_terminal_customer,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.pi_number as gpi_no,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,portofd.location_xid as d_port,ob.update_user as update_user,ob.early_pickup_date as early_pickup_date,ob.f_etd as f_etd   from tri_order_base ob  left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid  where ob.order_base_gid in ("+ ob_gid_str +")";
        data = $.queryService.jdbcTemplate.queryForList(select_sql);
        logmsg("============构造的data为=============" + common.toJson(data))

        //throw '未查到基础订单数据，请刷新后重试'
    }else {

    }
    for (var i = 0; i < data.length; i++) {
        data[i].put("require_etd",require_etd); //要求ETD
        data[i].put("require_eta",require_eta); //要求ETA
        data[i].put("destination_port_free_date",aux.destination_port_free_date); //目的港免箱期
        data[i].put("servprov_xid",aux.servprov_xid); //委托货代
        data[i].put("f_etd",aux.f_etd); //驳船ETD

        log_work_group_list.add(data[i].region);
        work_group_list.add(data[i].log_work_group);
    }
    // 2、构造邮件
    // 2.1、标题
    var title="取消订舱委托邮件提醒";
    if (otmHost.indexOf('otm.trinasolar')<0) {
        title="取消订舱委托邮件提醒(测试)";
    }
    // 2.2、正文
    var content = "取消订舱委托邮件提醒：\n\t"
    content = content + cancel_reason + "\n\t"
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>PI到行</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>供应商</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>航程(ETD起运港ETA目的港)</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>客户名</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>贸易方式</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>免用箱</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>物流操作人员</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>end  coustmer</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>预计提货时间</th><th style='border:0.5px solid #000000' bgcolor='#FFFF00'>UTILITY  OR DISTRIBUTION</th></tr>"
    var user_map = common.hashMap();
    for (var k = 0; k < data.length; k++) {
        var user = data[k].update_user.toString().replace("TRINA.","");
        if (!user_map.get(data[k].update_user)) {
            // var user_list = $.queryService.select("gl_user").eq("gl_user_gid",data[k].update_user).findAll();
            var user_list = $.queryService.select("choice").eq("category","user_id").eq("value",data[k].update_user).findAll();
            if (user_list.length > 0) {
                // user_map.put(data[k].update_user,user_list[0].username);
                // user = user_list[0].username;
                user_map.put(data[k].update_user,user_list[0].label);
                user = user_list[0].label;
            }
        }else {
            user = user_map.get(data[k].update_user);
        }
        data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : data[k].early_pickup_date.toString().substring(0,10);
        data[k].require_etd = _isNullOrEmpty(data[k].require_etd) ? '' : data[k].require_etd.toString().substring(0,10);
        data[k].require_eta = _isNullOrEmpty(data[k].require_eta) ? '' : data[k].require_eta.toString().substring(0,10);
        data[k].port_of_load_location_gid = _isNullOrEmpty(data[k].port_of_load_location_gid) ? '' : data[k].port_of_load_location_gid.toString().replace('TRINA.','');
        data[k].port_of_dis_location_gid = _isNullOrEmpty(data[k].port_of_dis_location_gid) ? '' : data[k].port_of_dis_location_gid.toString().replace('TRINA.','');

        data[k].customer = _isNullOrEmpty(data[k].customer) ? '' : data[k].customer;
        data[k].terminal_customer = _isNullOrEmpty(data[k].terminal_customer) ? (_isNullOrEmpty(data[k].head_terminal_customer)?'':data[k].head_terminal_customer ): data[k].terminal_customer;

        content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000'>"+ data[k].region +"</td><td style='border:0.5px solid #000000'>"+ data[k].gpi_no +"</td><td style='border:0.5px solid #000000'>"+ data[k].new_ac_set +"</td><td style='border:0.5px solid #000000'>"+ data[k].servprov_xid +"</td><td style='border:0.5px solid #000000'>"+((_isNullOrEmpty(data[k].require_etd) && _isNullOrEmpty(data[k].require_eta)) ? '' : (data[k].require_etd +"("+ data[k].port_of_load_location_gid +")/"+ data[k].require_eta+"("+ data[k].port_of_dis_location_gid +")"))    +"</td><td style='border:0.5px solid #000000'>"+ data[k].customer +"</td><td style='border:0.5px solid #000000'>"+ data[k].INCO_TERM_GID +"</td><td style='border:0.5px solid #000000'>"+ data[k].destination_port_free_date +"</td><td style='border:0.5px solid #000000'>"+ user +"</td><td style='border:0.5px solid #000000'>"+ data[k].terminal_customer +"</td><td style='border:0.5px solid #000000'>"+ data[k].early_pickup_date +"</td><td style='border:0.5px solid #000000'>"+ data[k].CHANNEL +"</td></tr>";
    }
    content = content + "</table>"
    // content = content + "谢谢！"

    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表

    // emailList.add("ian.gao@greaconsulting.com");//gaoyang
    // emailList.add("winfield.zhou@greaconsulting.com");//zhouwenfei
    if (log_work_group_list.size() <= 0) {
        throw '未查询到区域，无法发送关务邮件，请检查基础订单工作组数据是否完善'
    }else {
        var log_work_group_list1 = common.arrayList();
        log_work_group_list.forEach(function(setr){
            log_work_group_list1.add(setr)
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
    if (!_isNullOrEmpty(serv_attribute4)) {
        var servprov_email_list = serv_attribute4.split(',');
        for (var m = 0; m < servprov_email_list.length; m++) {
            logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
            if (common.checkSpecialStr(servprov_email_list[m].toString())) {
                throw '承运商['+ servprov_xid +']维护的邮箱数据['+serv_attribute4+']存在特殊字符，请重新维护'
            }
            if (!common.isNullOrEmpty(servprov_email_list[m])){
                logmsg("===要添加承运商邮箱为"+servprov_email_list[m])
                emailList.add(servprov_email_list[m])
            }
        }
        //emailList.addAll(servprov_email_list);
    }
    var work_group_list1 = common.arrayList();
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

    var file_return = common.designateServprovCreateEmail($,data,ob_gid_str);

    var fileName = "订舱委托("+ aux.servprov_xid +").xls"
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type","取消订舱委托")
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("email_log",email_log_map);
    common.sendEmailWithFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, file_return, fileName);
}
/*校验车牌号*/
function _isVehicleNumber(vehicleNumber) {
    // var result = false;
    // if (vehicleNumber.length == 7){
    //     var express = /^[京津沪渝冀豫云辽黑湘皖鲁新苏浙赣鄂桂甘晋蒙陕吉闽贵粤青藏川宁琼使领]{1}[A-Z]{1}[A-Z0-9]{4}[A-Z0-9挂港澳]{1}$/;
    //     result = express.test(vehicleNumber);
    // }
    // return result;
    return true
}
//item导入
actions.item_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var message='';
    var insert_list=common.arrayList()
    var update_list=common.arrayList()
    var insert_package_list=common.arrayList()
    for (var i = 0; i < rows.length; i++) {
        var insert_item_map=common.hashMap()
        var update_item_map=common.hashMap()
        var insert_package_map=common.hashMap()
        row=rows[i].header
        var kitem=$.queryService.select("item").eq("item_gid","TRINA."+row.item_xid).findAll("item_gid")
        if (kitem.length){
            //更新
            update_item_map.put("item_gid","TRINA."+row.item_xid)
            update_item_map.put("description","TRINA."+row.description)
            update_list.add(update_item_map)
        }else{
            insert_item_map.put("item_xid",row.item_xid)
            insert_item_map.put("item_gid","TRINA."+row.item_xid)
            insert_item_map.put("description",row.description)
            insert_item_map.put("domain_name","TRINA")
            insert_item_map.put("effective_date",common.now())
            insert_item_map.put("attribute1","料件")
            insert_package_map.put("packaged_item_xid",row.item_xid)
            insert_package_map.put("packaged_item_gid","TRINA."+row.item_xid)
            insert_package_map.put("item_gid","TRINA."+row.item_xid)
            insert_package_map.put('is_allow_mixed_freight',"Y")
            insert_list.add(insert_item_map)
            insert_package_list.add(insert_package_map)
        }
        //执行新增
        try {

        } catch (e) {
            message+='第'+(i+1)+'行'+e
        }
    }
    if (insert_list.length || insert_package_list.length){
        $.queryService.batchInsert("item", insert_list);
        $.queryService.batchInsert("packaged_item", insert_package_list);
    }
    if(update_list.length){
        $.queryService.batchUpdate("item", update_list,"description");

    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
    }
}
//打开更新结算公司
actions.batch_update_sp_lines_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var ob_list = aux.ob_list;
    var selectAll = aux.selectAll;
    logmsg("===========ob_list==========" + ob_list);
    logmsg("===========selectAll==========" + selectAll);
    if (rows.length>1){
        rows[0].ac_set=""
        rows[0]._TX_CODE="I"
    }
    rows.forEach(function (row) {
        if (row.scp_deleted=='Y'){
            throw  '基础订单行号为'+row.order_base_line_xid+"的明细已有删除标识,不能更新结算公司"
        }
    })

    var ob_gid_hashSet=new java.util.HashSet()
    rows.forEach(function (row) {
        ob_gid_hashSet.add(row.order_base_gid)
    })

    //检查是否有已发放和未发放的混合勾选操作
    var check_ob_map = common.hashMap();
    var count_new = 0;
    var count_released = 0;
    rows.forEach(function (row) {
        if (!check_ob_map[row.order_base_gid]) {
            logmsg("===========row.order_base_gid==========" + row.order_base_gid);
            for (var i = 0; i < ob_list.length; i++) {
                logmsg("===========ob_list[i].order_base_gid==========" + ob_list[i].order_base_gid);
                if (ob_list[i].order_base_gid == row.order_base_gid) {
                    check_ob_map.put(row.order_base_gid,ob_list[i]);
                    break;
                }
            }
        }
        logmsg("===========check_ob_map==========" + check_ob_map);
        if (!check_ob_map[row.order_base_gid]) {
            throw '出错，请刷新后重试'
        }else {
            if (check_ob_map[row.order_base_gid].status == 'new' || check_ob_map[row.order_base_gid].status == 'release_cancel') {
                count_new++;
            }else {
                count_released++;
            }
        }
    })
    logmsg("===========count_new==========" + count_new);
    logmsg("===========count_released==========" + count_released);
    if (count_new > 0 && count_released > 0) {
        throw '已发放的基础订单的明细，不能批量操作修改结算公司，请单独操作'
    }else if (count_new == 0 && count_released == 0) {
        throw '出错，请刷新后重试'
    }
    if (count_released > 0 && count_new == 0) {
        // 全部是已发放的基础订单，直接同步并提示
        var msg = '';
        ob_gid_hashSet.forEach(function (ob_gid) {
            var ac_set = check_ob_map[ob_gid].clearing_company;
            var bu = check_ob_map[ob_gid].bu;
            if (_isNullOrEmpty(ac_set)) {
                //查询已发放明细的结算公司信息
                var select_acset_line_sql = "select ac_set,bu from tri_order_base_line where order_base_gid = '"+ ob_gid +"' and released_qty > 0 and ac_set is not null order by insert_date desc";
                logmsg("===========select_acset_line_sql==========" + select_acset_line_sql);
                var select_acset_line = $.queryService.jdbcTemplate.queryForList(select_acset_line_sql);
                if (select_acset_line.length > 0) {
                    ac_set = select_acset_line[0].ac_set;
                    bu = select_acset_line[0].bu;

                    var update_ob_sql = "UPDATE tri_order_base SET clearing_company='"+ ac_set +"',bu='"+ (_isNullOrEmpty(bu) ? '' : bu) +"'WHERE (order_base_gid = '"+ ob_gid +"' )"
                    logmsg("===========update_ob_sql==========" + update_ob_sql);
                    $.queryService.jdbcTemplate.update(update_ob_sql)
                }
            }
            var update_sql = "UPDATE tri_order_base_line SET ac_set='"+ ac_set +"',bu='"+ (_isNullOrEmpty(bu) ? '' : bu) +"'WHERE (order_base_gid = '"+ ob_gid +"' ) AND (ac_set <> '"+ ac_set +"' or ac_set is null) and scp_deleted <> 'Y' and (released_qty <= 0 or released_qty is null)"
            logmsg("===========update_sql==========" + update_sql);
            $.queryService.jdbcTemplate.update(update_sql)
            msg = msg + "基础订单["+ (_isNullOrEmpty(ob_gid) ? '' : ob_gid.toString().replace("TRINA.","")) +"]下明细结算公司已同步为["+ ac_set +"]，BU已同步为["+ bu +"];\n\t";
        })
        response.setCode('refresh');
        // response.setMessageType('error');
        response.setMessageDurative(true);
        response.setMessage(msg);
    }else {
        // 全部是未发放的基础订单，进行选择操作
        // //已生成运单的基础订单不能更新账套
        // ob_gid_hashSet.forEach(function (ob_gid) {
        //     var list=$.queryService.select("shipment_query").eq("order_base_gid",ob_gid).findAll("order_base_gid")
        //     if (list.length){
        //         throw 'ID为'+ob_gid.replace("TRINA.","")+"的基础订单已生成运单,不能更新账套"
        //     }
        // })
        response.setCode('dataset')
        response.appendCode('raw_event')
        response.appendData({
            'name': 'reservoir_area_data',
            'value': rows[0]
        })
        response.appendData(common.arrayList({
            'rawEventName': 'reservoir_area_data.showDialog',
            'rawEventData': 'data'
        }))
    }
}

//更新基础订单明细结算公司
actions.batch_update_acset = function($,namespace, request, response) {
    var aux = request.body.aux;
    var ac_set=aux.ac_set
    if (common.isNullOrEmpty(ac_set)){
        throw '结算公司必填！'
    }
    var rows=aux.rows
    logmsg("========rows的长度为"+rows.length)
    logmsg("========rows为"+common.toJson(rows))
    var selectAll=aux.selectAll
    var headrows=aux.headrows
    if (selectAll){
        //全选,则把未勾选的明细也添加上
        var ob_gid_list=common.arrayList()
        headrows.forEach(function (head) {
            ob_gid_list.add(head.order_base_gid)
        })
        var obl_gid_list=common.arrayList()
        rows.forEach(function (row) {
            obl_gid_list.add(row.order_base_line_gid)
        })
        var other_obl_list=$.queryService.select("order_base_line_query").in("order_base_gid",ob_gid_list).notIn("order_base_line_gid",obl_gid_list).findAll()
        rows.addAll(other_obl_list)
    }
    logmsg("========newrows的长度为"+rows.length)
    logmsg("========newrows为"+common.toJson(rows))
    var bu=""
    var bu_check_list = $.queryService.select("basemodel").eq("query_type","BU_CONTRAST_AC_SET").eq("des",ac_set).findAll("sou1");
    if (bu_check_list.length){
        bu=bu_check_list[0].sou1
    }else{
        bu=null
    }
    //按基础订单号分组,把基础订单号下的明细的结算公司和bu一起更新
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.order_base_gid
    }));
    map.forEach(function (key,list) {
        var list=$.queryService.select("order_base").eq("order_base_gid",key).findAll("order_base_xid","status","push_cms")
        if (list.length){
            if(list[0].status =='partial_released' || list[0].status =='released'){
                throw "基础订单号为"+list[0].order_base_xid+"已发放,不能更新结算公司"
            }
        }
        $.queryService.createUpdate("order_base_line").eq("order_base_gid", key).ne("scp_deleted","Y")
            .set("ac_set", ac_set)
            .set("bu",bu)
            .update()
        //更新基础订单头的clearing_company和bu
        $.queryService.createUpdate("order_base").eq("order_base_gid", key)
            .set("clearing_company", ac_set)
            .set("bu",bu)
            .update()
        //更新订单上的结算公司和bu
        $.queryService.createUpdate("order_release").eq("ob_gid", key)
            .set("attribute3", ac_set)
            .set("bu",bu)
            .update()
    })
    response.code = "none";
    response.message = "更新成功";
}
//物流批量导入修改派车信息
actions.batch_update_pcinfo_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var message='';
    var row
    //记录更新日志的list
    var insert_log_list=common.arrayList()
    //要调用wms装车计划接口的list
    var update_list=common.arrayList()
    //发送订阅的运单list
    var dy_list=common.arrayList()

    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header
        dy_list.add("TRINA."+row.shipment_xid)
        var update_map=common.hashMap(
            "attribute11",row.attribute11,
            "attribute9",row.attribute9,
            "attribute10",row.attribute10,
            "attribute13",row.attribute13,
            "attribute16",row.attribute16,
            "total_ship_unit_count",row.total_ship_unit_count,
            "empty_container_finish_time",row.empty_container_finish_time,
            "empty_container_address",row.empty_container_address
        )
        var out_going_list= $.queryService.select("shipment_query").eq("shipment_gid","TRINA."+row.shipment_xid).findAll("is_outgoing","attribute_number4")
        if (out_going_list.length>0 &&out_going_list[0].attribute_number4!='3'){
            var update = $.queryService.createUpdate("shipment").eq("shipment_gid","TRINA."+row.shipment_xid);
            var equipments=$.queryService.select("shipment").eq("shipment_gid","TRINA."+row.shipment_xid).findAll("first_equipment_group_gid","total_ship_unit_count")
            var update_total_unit_flag=false
            for (var key in update_map) {
                if (!common.isNullOrEmpty(update_map[key])) {
                    /*if (!(out_going_list[0].is_outgoing=='1' && (key == 'attribute11' || key == 'attribute13' || key == 'attribute16'))){
                        update.set(key,update_map[key]);
                    }*/
                    if (key=="attribute11"){
                        //更新车牌号时更新到对应的订单上
                        var shipment_gid_list_all=common.arrayList()
                        shipment_gid_list_all.add("TRINA."+row.shipment_xid)
                        common.update_or_attribute19($,shipment_gid_list_all,update_map[key])
                    }
                    if (key=="total_ship_unit_count" && update_map[key].toString()!=(equipments[0].total_ship_unit_count==null?0:equipments[0].total_ship_unit_count.toString())){
                        update_total_unit_flag=true
                    }
                    update.set(key,update_map[key]);
                }
            }
            update.update()
            if (equipments.length && equipments[0].first_equipment_group_gid && equipments[0].first_equipment_group_gid.indexOf("按托")>=0 && update_total_unit_flag){
                //车型为按托类型的更新了托盘数重新计算运单费用
                try {
                    logmsg("=========运单号为"+row.shipment_xid)
                    common.recalculate_shipment_cost($, "TRINA."+row.shipment_xid)
                } catch (e) {
                    logmsg("===========重新计算运单费用报错"+e)
                }
            }
            var insert_log_map=common.hashMap(
                "shipment_gid","TRINA."+row.shipment_xid,
                "attribute11",row.attribute11,
                "attribute9",row.attribute9,
                "attribute10",row.attribute10,
                "attribute13",row.attribute13,
                "attribute16",row.attribute16,
                "total_ship_unit_count",row.total_ship_unit_count,
                "empty_container_finish_time",row.empty_container_finish_time,
                "empty_container_address",row.empty_container_address
            )
            insert_log_list.add(insert_log_map)
        }
        row=$.queryService.select("shipment_query").eq("shipment_gid","TRINA."+row.shipment_xid).find()
        if (row && row.attribute_number4=='2'){
            var order_release_gid=$.queryService.select("order_movement").eq("shipment_gid",row.shipment_gid).find()
            var other_shipment_gid=$.queryService.select("order_movement_query").eq("order_release_gid",order_release_gid.order_release_gid).ne("shipment_gid",row.shipment_gid).ne("sm__attribute_number4","4").find()
            if (!common.isNullOrEmpty(other_shipment_gid)  && !common.isNullOrEmpty(other_shipment_gid.shipment_gid)){
                //更新海运段的运单信息
                var update_total_unit_flag=false
                var equipments=$.queryService.select("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid).findAll("first_equipment_group_gid","total_ship_unit_count")
                var out_going_list= $.queryService.select("shipment_query").eq("shipment_gid",other_shipment_gid.shipment_gid).findAll("is_outgoing")
                var update = $.queryService.createUpdate("shipment").eq("shipment_gid",other_shipment_gid.shipment_gid);
                for (var key in update_map) {
                    if (!common.isNullOrEmpty(update_map[key])){
                        /*if (!(out_going_list.length && out_going_list[0].is_outgoing=='1' && (key == 'attribute11' || key == 'attribute13' || key == 'attribute16'))){
                            update.set(key,update_map[key]);
                        }*/
                        if (key=="total_ship_unit_count" && update_map[key].toString()!=(equipments[0].total_ship_unit_count==null?0:equipments[0].total_ship_unit_count.toString())){
                            update_total_unit_flag=true
                        }
                        update.set(key,update_map[key]);
                    }
                }
                update.update()
                var other_shipment_list=$.queryService.select("shipment_query").eq("shipment_gid",other_shipment_gid.shipment_gid).findAll()
                if (other_shipment_list.length){
                    update_list.add(other_shipment_list[0])
                }
                if (equipments.length && equipments[0].first_equipment_group_gid && equipments[0].first_equipment_group_gid.indexOf("按托")>=0 && update_total_unit_flag){
                    //车型为按托类型的更新了托盘数重新计算运单费用
                    try {
                        logmsg("=========运单号为"+other_shipment_gid.shipment_gid)
                        common.recalculate_shipment_cost($, other_shipment_gid.shipment_gid)
                    } catch (e) {
                        logmsg("===========重新计算运单费用报错"+e)
                    }
                }
            }
        }
    }
    if (insert_log_list.length){
        $.queryService.batchInsert("bs_dispatch_change_log",insert_log_list);
    }
    dy_list=$.queryService.select("shipment_query").in("shipment_gid",dy_list).eq("attribute_number4","1").ne("attribute_number5","3").findAll()
    logmsg("=========更新列表为"+common.toJson(update_list))
    try { //调用装车计划接口并生成日志
        if (update_list.length){
            common.resolve_loading_plan_result($, update_list)
        }
    } catch (e) {
        logmsg("=======修改派车信息调用装车计划接口报错为"+e)
    }
    //调用公路订阅公共方法
    try {
        if (dy_list.length){
            //common.elaneRoadSubscribeCommon($, dy_list)
        }
    } catch (e) {
        logmsg("=======修改派车信息调用订阅接口报错为"+e)
    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
    }
}

//打开更新运单号
actions.update_shipment_no_open = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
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
actions.update_shipment_no = function($,namespace, request, response) {
    var aux = request.body.aux;
    var shipment_xid=aux.shipment_xid
    if (common.isNullOrEmpty(shipment_xid)){
        throw '运单号不能为空！'
    }
    var rows=aux.rows
    var row=rows[0]
    $.queryService.createUpdate("lw_pod").eq("pod_no", row.pod_no)
        .set("shipment_gid", "TRINA."+shipment_xid)
        .update()
    response.code = "none";
    response.message = "更新成功";
}

//删除装车计划按钮
actions.loading_plan_delete = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    //调用装车计划接口并生成日志
    rows.forEach(function (row) {
        row.put("push_wms_flag","2")
    })
    common.resolve_loading_plan_result($,rows,'delete')
    response.message = "推送成功";
}
// 给关务发送订舱确认邮件
common.sendEmailToCustomsAffairs = function($,rows,aux){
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

    var select_sql = "select ob.booking_remark,ob.epc,ob.epo,ob.destination_port_free_date,ob.etd,ob.booking_no,ob.f_vsl_voy,ob.inspection_number,ob.eta,ob.etd,ob.m_vsl_voy,ob.bl_no,ob.servprov_gid,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,portofd.location_xid as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.terminal_customer,obl.order_base_line_xid as order_base_line_xid,obl.lot_no as lot_no,obl.ctr as ctr,obl.type as type,obl.power as power,obl.qty as qty,lsour.location_xid as location_xid,lsour.province_code as province_code,lsour.city as city,lsour.description as description,lsour.attribute2 as attribute2,lsour.attribute3 as attribute3,obl.ac_set as ac_set,ob.update_user as update_user,obl.dest_location_gid as dest_location_name,ob.early_pickup_date as early_pickup_date from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid left join location lsour on obl.source_location_gid = lsour.location_gid where ob.order_base_gid in ("+ ob_gid_str +")";
    logmsg("============select_sql=============" + select_sql)
    var data = $.queryService.jdbcTemplate.queryForList(select_sql);

    var log_work_group_list = new java.util.HashSet();
    if (data.size() <= 0) {
        throw '未查到基础订单数据，请刷新后重试'
    }else {
        for (var i = 0; i < data.length; i++) {
            log_work_group_list.add(data[i].sales_area);
        }
    }
    // 2、构造邮件
    // 2.1、标题
    var servprov_xid = data[0].servprov_gid.toString().replace('TRINA.','');
    var title="预配确认("+ servprov_xid + "/" + rows[0].inco_term_gid +  "/" + rows[0].opi_number + "/" + rows[0].customer +")";
    if (otmHost.indexOf('otm.trinasolar')<0) {
        title="预配确认("+ servprov_xid + "/" + rows[0].inco_term_gid +  "/" + rows[0].opi_number + "/" + rows[0].customer +")(测试)";
    }
    // 2.2、正文
    var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>订舱确认邮件提醒，具体信息如下：</h4>"

    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000'>合同基础订单头PI</th><th style='border:0.5px solid #000000'>提单号</th><th style='border:0.5px solid #000000'>箱量</th><th style='border:0.5px solid #000000'>船名航次</th><th style='border:0.5px solid #000000'>ETD</th><th style='border:0.5px solid #000000'>ETA</th><th style='border:0.5px solid #000000'>起运港</th><th style='border:0.5px solid #000000'>目的港</th><th style='border:0.5px solid #000000'>船公司</th><th style='border:0.5px solid #000000'>提货时间</th></tr>"
    for (var k = 0; k < data.length; k++) {
        data[k].pi_number = _isNullOrEmpty(data[k].pi_number) ? '' : data[k].pi_number;
        data[k].bl_no = _isNullOrEmpty(data[k].bl_no) ? '' : data[k].bl_no;
        data[k].eta = _isNullOrEmpty(data[k].eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].etd = _isNullOrEmpty(data[k].etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].epo = _isNullOrEmpty(data[k].epo) ? '' : common.formatDateTime(common.parseDateTime(data[k].epo.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].epc = _isNullOrEmpty(data[k].epc) ? '' : common.formatDateTime(common.parseDateTime(data[k].epc.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].require_etd = _isNullOrEmpty(data[k].require_etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].require_eta = _isNullOrEmpty(data[k].require_eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].event_date = common.formatDateTime(common.now().plusHours(8), 'yyyy-MM-dd')
        var list=$.queryService.select("sku_package_query").eq("order_base_line_gid","TRINA."+data[k].ORDER_BASE_LINE_XID).findAll()
        var weight=0
        var volume=0
        if (list.length){
            var sk__per_weight=0
            var sk__per_width=0
            var sk__per_height=0
            var sk__per_length=0
            for (var i = 0; i < list.length; i++) {
                if (list[i].sk__per_weight>list[0].sk__per_weight){
                    sk__per_weight=list[i].sk__per_weight
                }else{
                    sk__per_weight=list[0].sk__per_weight
                }
                if (list[i].sk__per_width>list[0].sk__per_width){
                    sk__per_width=list[i].sk__per_width
                }else{
                    sk__per_width=list[0].sk__per_width
                }
                if (list[i].sk__per_height>list[0].sk__per_height){
                    sk__per_height=list[i].sk__per_height
                }else{
                    sk__per_height=list[0].sk__per_height
                }
                if (list[i].sk__per_length>list[0].sk__per_length){
                    sk__per_length=list[i].sk__per_length
                }else{
                    sk__per_length=list[0].sk__per_length
                }
            }
            weight+=sk__per_weight==null?0:parseFloat(sk__per_weight)
            volume+=(sk__per_width==null?0:parseFloat(sk__per_width))*(sk__per_height==null?0:parseFloat(sk__per_height))*(sk__per_length==null?0:parseFloat(sk__per_length))
        }
        data[k].weight=weight
        data[k].volume=volume
    }
    content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td  style='border:0.5px solid #000000'>"+ data[0].pi_number +"</td><td  style='border:0.5px solid #000000'>"+ data[0].bl_no +"</td><td  style='border:0.5px solid #000000'>"+ data[0].ctr +"</td><td  style='border:0.5px solid #000000'>"+ data[0].m_vsl_voy +"</td><td  style='border:0.5px solid #000000'>"+ data[0].etd  +"</td><td style='border:0.5px solid #000000'>"+ data[0].eta +"</td><td style='border:0.5px solid #000000'>"+ data[0].s_port +"</td><td style='border:0.5px solid #000000'>"+ data[0].d_port +"</td><td style='border:0.5px solid #000000'>"+ data[0].inspection_number +"</td><td style='border:0.5px solid #000000'>"+ data[0].early_pickup_date +"</td></tr>";
    content = content + "</table>"
    content = content + "<h5>谢谢！</h5></body></html>"
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    // emailList.add("ian.gao@greaconsulting.com");//gaoyang
    // emailList.add("winfield.zhou@greaconsulting.com");//zhouwenfei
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
    logmsg("emailList=========="+emailList);

    var file_return = common.construction_of_customs_attachments($,data,ob_gid_str);

    var fileName = "预配确认("+ servprov_xid +").xls"
    common.sendEmailWithFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, file_return, fileName);
}


//运单管理-出库结果明细查询--打开panel
actions.CkResultOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var list
    response.setCode('dataset')
    response.appendCode('raw_event')
    if(row.parcel_zone.indexOf("海外")>=0){
        list = $.queryService.select("shipment_loadboxQuery").eq("shipmentid",row.shipment_xid).findAll();
        response.appendData({
            'name': 'loadbox_overseadata',
            'value': {
                rows: list
            }
        })
        response.appendData(common.arrayList({
            'rawEventName': 'loadbox_overseadata.showDialog',
            'rawEventData': 'data'
        }))
    }else{
        list = $.queryService.select("shipment_loadboxinQuery").eq("shipmentid",row.shipment_xid).findAll();
        response.appendData({
            'name': 'loadbox_inlanddata',
            'value': {
                rows: list
            }
        })
        response.appendData(common.arrayList({
            'rawEventName': 'loadbox_inlanddata.showDialog',
            'rawEventData': 'data'
        }))
    }

}

//异步执行亿海蓝出库结果接口的日志保存
tasks.wmstotmsinterface_task = function ($, taskContext, args) {
    var rows=args[0]
    var message=args[1]
    var update_list=args[2]
    if (update_list.length){
        $.queryService.createUpdate("shipment").in("shipment_gid", update_list)
            .set("is_outgoing", "1").update()
    }
    var interface_log_map=common.hashMap()
    if (common.isNullOrEmpty(message)){
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }else{
        interface_log_map.put("error_message",message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    interface_log_map.put("interface_code","wmstotmsapi");	//接口代码
    interface_log_map.put("interface_name","仓库出库结果接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",common.toJson(rows));	//请求报文
    interface_log_map.put("response_data",message);	//响应报文
    $.queryService.insert("interface_log2",interface_log_map);

}

// 修改件毛体给关务、物流工作组发邮件
common.sendEmailToGuAndWorkGroup = function($,rows,aux,image_code,push_cms,interface_flag,error_message,para_title,remark,change_message){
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

    var select_sql = "select ob.actual_sail_time,ob.opi_number,ob.booking_remark,ob.epc,ob.epo,ob.destination_port_free_date,ob.etd,ob.booking_no,ob.f_vsl_voy,ob.inspection_number,ob.eta,ob.etd,ob.m_vsl_voy,ob.bl_no,ob.servprov_gid,ob.port_of_load_location_gid,ob.port_of_dis_location_gid,ob.order_base_xid as order_base_xid,ob.sales_area as sales_area,ob.region as region,ob.channel as channel,ob.customer as customer,ob.pi_number as pi_number,ob.log_work_group as log_work_group,ob.inco_term_gid as inco_term_gid,portofl.location_xid as s_port,ob.f_eta as f_eta,ob.f_etd as f_etd,ob.f_atd as f_atd,portofd.location_xid as d_port,obl.gpi_no,obl.pallets,obl.pcs_source,obl.terminal_customer as terminal_customer,obl.order_base_line_xid as order_base_line_xid,obl.lot_no as lot_no,ob.ctr as ctr,obl.type as type,obl.power as power,obl.qty as qty,lsour.location_xid as location_xid,lsour.province_code as province_code,lsour.city as city,lsour.description as description,lsour.attribute2 as attribute2,lsour.attribute3 as attribute3,obl.ac_set as ac_set,obl.new_ac_set as new_ac_set,ob.update_user as update_user,obl.dest_location_gid as dest_location_name,ob.early_pickup_date as early_pickup_date from tri_order_base ob left join tri_order_base_line obl on obl.order_base_gid = ob.order_base_gid left join location portofl on ob.port_of_load_location_gid = portofl.location_gid left join location portofd on portofd.location_gid = ob.port_of_dis_location_gid left join location lsour on obl.source_location_gid = lsour.location_gid where obl.scp_deleted!='Y' and ob.order_base_gid in ("+ ob_gid_str +")";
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
    //添加装箱人员 订舱人员展示
    var label_list =  $.queryService.select("order_base_query").eq("order_base_gid",rows[0].order_base_gid).findAll()
    var zx_prople=label_list.length>0?(common.isNullOrEmpty(label_list[0].zx_user_label)?(common.isNullOrEmpty(label_list[0].zx_user)?"":label_list[0].zx_user):label_list[0].zx_user_label):""

    var bl_event_list=$.queryService.select("bl_event").eq("order_base_gid",rows[0].order_base_gid).eq("bl_event_code","booking_commission").orderBy("insert_date", "DESC").findAll("insert_user")
    if(bl_event_list.length){
        label_list= $.queryService.select("choice").eq("category","user_id").eq("value",bl_event_list[0].insert_user).findAll("label")
        var dc_people=label_list.length>0?label_list[0].label:bl_event_list[0].insert_user
    }else{
        var dc_people=""
    }

    // 2、构造邮件
    // 2.1、标题
    var servprov_xid =common.isNullOrEmpty(data[0].servprov_gid)?"":data[0].servprov_gid.toString().replace('TRINA.','');
    var title=(push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ servprov_xid + "/" + rows[0].inco_term_gid +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].portofl__location_xid+"/"+rows[0].portofd__location_xid +"/"+rows[0].bl_no +")";
    if (!common.isNullOrEmpty(para_title)){
        title=para_title+"("+ servprov_xid + "/" + rows[0].inco_term_gid +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].portofl__location_xid+"/"+rows[0].portofd__location_xid +"/"+rows[0].bl_no +")";
    }
    if (otmHost.indexOf('otm.trinasolar')<0) {
        title=(push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ servprov_xid + "/" + rows[0].inco_term_gid +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].portofl__location_xid+"/"+rows[0].portofd__location_xid +"/"+rows[0].bl_no +")(测试)";
        if (!common.isNullOrEmpty(para_title)){
            title=para_title+"("+ servprov_xid + "/" + rows[0].inco_term_gid +  "/" + rows[0].opi_number + "/" + rows[0].customer+"/"+rows[0].portofl__location_xid+"/"+rows[0].portofd__location_xid +"/"+rows[0].bl_no +")(测试)";
        }
    }
    // 2.2、正文
    var interface_message=interface_flag==true?"报关接口同步成功":"报关接口同步失败:"+error_message
    var booking_remark="订舱备注:"+(common.isNullOrEmpty(data[0].booking_remark)?"":data[0].booking_remark)
    var email_change_message="更新记录:"+(common.isNullOrEmpty(change_message)?"":change_message)
    logmsg("==========change_message为"+change_message)
    logmsg("==========email_change_message为"+email_change_message)
    var remarks="备注:"+(common.isNullOrEmpty(remark)?"":remark)
    if (push_cms=='0'){
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+remarks+"</h4><h4>预配及装箱信息反馈邮件提醒，具体信息如下：</h4>"
    }else{
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+remarks+"</h4><h4>修改件毛体邮件提醒，具体信息如下：</h4>"
    }
    if (!common.isNullOrEmpty(para_title)){
        var content = "<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body><h4>装箱人员:"+zx_prople+"</h4><h4>订舱人员:"+dc_people+"</h4><h4>"+interface_message+"</h4><h4>"+booking_remark+"</h4><h4>"+email_change_message+"</h4><h4>修改船期邮件提醒，具体信息如下：</h4>"
    }
    content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 1px #000000'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>区域</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>OPI NO.</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>shipper</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>箱量</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船名航次</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETD</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>ETA</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>起运港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的港</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>船公司</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提货时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>实际开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计开船时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船预计到港时间</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>驳船实际开船时间</th></tr>"
    for (var k = 0; k < data.length; k++) {
        data[k].pi_number = _isNullOrEmpty(data[k].pi_number) ? '' : data[k].pi_number;
        data[k].bl_no = _isNullOrEmpty(data[k].bl_no) ? '' : data[k].bl_no;
        data[k].booking_no = _isNullOrEmpty(data[k].booking_no) ? '' : data[k].booking_no;
        data[k].eta = _isNullOrEmpty(data[k].eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].etd = _isNullOrEmpty(data[k].etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].epo = _isNullOrEmpty(data[k].epo) ? '' : common.formatDateTime(common.parseDateTime(data[k].epo.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].epc = _isNullOrEmpty(data[k].epc) ? '' : common.formatDateTime(common.parseDateTime(data[k].epc.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].early_pickup_date = _isNullOrEmpty(data[k].early_pickup_date) ? '' : common.formatDateTime(common.parseDateTime(data[k].early_pickup_date.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].require_etd = _isNullOrEmpty(data[k].require_etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].require_eta = _isNullOrEmpty(data[k].require_eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].require_eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].event_date = common.formatDateTime(common.now().plusHours(8), 'yyyy-MM-dd')
        data[k].actual_sail_time = _isNullOrEmpty(data[k].actual_sail_time) ? '' : common.formatDateTime(common.parseDateTime(data[k].actual_sail_time.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].f_eta = _isNullOrEmpty(data[k].f_eta) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_eta.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].f_etd = _isNullOrEmpty(data[k].f_etd) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_etd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')
        data[k].f_atd = _isNullOrEmpty(data[k].f_atd) ? '' : common.formatDateTime(common.parseDateTime(data[k].f_atd.toString().substring(0,19), "yyyy-MM-dd HH:mm:ss").plusHours(8), 'yyyy-MM-dd')

    }
    content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].region +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].opi_number +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].new_ac_set +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].bl_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].booking_no +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].ctr +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].m_vsl_voy +"</td><td  style='border:0.5px solid #000000'>"+ data[0].etd  +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].eta +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].s_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].d_port +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].inspection_number +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].early_pickup_date +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].actual_sail_time +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].f_etd +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].f_eta +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ data[0].f_atd +"</td></tr>";
    content = content + "</table>"
    content = content + "<h5>谢谢！</h5></body></html>"
    // 2.3、邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    if (!_isNullOrEmpty(serv_attribute4)) {
        var servprov_email_list = serv_attribute4.split(',');
        for (var m = 0; m < servprov_email_list.length; m++) {
            logmsg("servprov_email_list[m]=========="+servprov_email_list[m]);
            if (common.checkSpecialStr(servprov_email_list[m].toString())) {
                throw '承运商['+ servprov_xid +']维护的邮箱数据['+serv_attribute4+']存在特殊字符，请重新维护'
            }
            if (!common.isNullOrEmpty(servprov_email_list[m])){
                logmsg("===要添加承运商邮箱为"+servprov_email_list[m])
                emailList.add(servprov_email_list[m])
            }
        }
        //emailList.addAll(servprov_email_list);
    }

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
    //获取附件
    var file_return2 = common.construction_of_customs_attachments($,data,ob_gid_str);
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

    var fileName2 = (push_cms=='0'?"预配及装箱信息反馈":"修改件毛体")+"("+ servprov_xid +").xls"
    if (!common.isNullOrEmpty(para_title)){
        fileName2 = para_title+"("+ servprov_xid +").xls"
    }
    //记录邮件发送日志
    var email_log_map=common.hashMap()
    email_log_map.put("email_type",common.isNullOrEmpty(para_title)?(push_cms=='0'?"预配及装箱信息反馈":"修改件毛体"):para_title)
    email_log_map.put("email_from","mail.trinasolar.com")
    email_log_map.put("email_to",emailList)
    email_log_map.put("email_title",title)
    email_log_map.put("email_text",content)
    email_log_map.put("insert_user",$.userName)
    $.queryService.insert("email_log",email_log_map);
    common.sendEmailWithoutFile2($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, bytes, fileName,file_return2,fileName2);
}

// 根据产品列表计算总重量和总体积
common.get_total_weight_and_volume = function($,type_list){
    var result_map=common.hashMap()
    var total_weight=0;
    var total_volume=0;
    type_list.forEach(function (type) {
        var list=$.queryService.select("sku_package_v").eq("sku",type).findAll()
        if (list.length){
            var per_weight=0
            var per_width=0
            var per_height=0
            var per_length=0
            for (var i = 0; i < list.length; i++) {
                if (list[i].per_weight>per_weight){
                    per_weight=list[i].per_weight
                }
                if (list[i].per_width>per_width){
                    per_width=list[i].per_width
                }
                if (list[i].per_height>per_height){
                    per_height=list[i].per_height
                }
                if (list[i].per_length>per_length){
                    per_length=list[i].per_length
                }
            }
            total_weight+=per_weight==null?0:parseFloat(per_weight)
            total_volume+=(per_width==null?0:parseFloat(per_width))*(per_height==null?0:parseFloat(per_height))*(per_length==null?0:parseFloat(per_length))
        }
    })
    result_map.put("total_weight",total_weight)
    result_map.put("total_volume",total_volume)
    return result_map
}
//更新对应订单的车牌号公共方法
common.update_or_attribute19 = function ($,shipment_gid_list,car_number) {
    var or_list=$.queryService.select("order_movement").in("shipment_gid",shipment_gid_list).findAll("order_release_gid")
    if (or_list.length){
        var or_gid_list=common.arrayList()
        or_list.forEach(function (or) {
            or_gid_list.add(or.order_release_gid)
        })
        if (or_gid_list.length){
            $.queryService.createUpdate("order_release").in("order_release_gid", or_gid_list)
                .set("attribute19", car_number).update()
        }
    }
}
//批量更新预计提货时间和仓库其他备注
actions.batch_update_etd_and_remark = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows = request.body.selectedRows;
    var sp_gid_list=common.arrayList()
    rows.forEach(function (row) {
        sp_gid_list.add(row.shipment_gid)
    })
    var update=$.queryService.createUpdate("shipment").in("shipment_gid", sp_gid_list)
    if(!common.isNullOrEmpty(aux.attribute_date2)) {
        update.set("attribute_date2",aux.attribute_date2)
    }
    if(!common.isNullOrEmpty(aux.ck_remark)) {
        update.set("attribute14",aux.ck_remark)
    }
    if(!common.isNullOrEmpty(aux.qt_remark)) {
        update.set("term_location_text",aux.qt_remark)
    }
    if(!common.isNullOrEmpty(aux.s_vsl_voy)) {
        update.set("s_vsl_voy",aux.s_vsl_voy)
    }
    if(!common.isNullOrEmpty(aux.transit_port)) {
        update.set("transit_port",aux.transit_port)
    }
    update.update()
    response.code = "none";
    response.message = "更新成功";
}
//获取明细起始地
common.getLineDest=function ($,data) {
    logmsg("=======data为"+common.toJson(data))
    var shipment_gid=data.shipment_gid
    logmsg("=======运单号为"+shipment_gid)
    var sour__location_xids=  $.queryService.select("shipment_lineQuery").eq("shipment_gid",shipment_gid).findAll("sour__location_xid")
    logmsg("=======明细为"+common.toJson(sour__location_xids))
    if (sour__location_xids.length){
        //使用明细的始发地
        var set = new java.util.HashSet()
        sour__location_xids.forEach(function (xid) {
            set.add(xid.sour__location_xid)
        })
        logmsg("=======set为"+common.toJson(set))
        if (set.size()>0){
            return  set.toString().replace("[","").replace("]","").replaceAll(",","/").replaceAll("\\s*","")
        }else{
            return data.sour__location_xid
        }
    }else{
        return data.sour__location_xid
    }
}

//获取dest_location_gid(入参包含收货联系人contacts、收货联系电话tel、收货详细地址detail_address,customer客户名称,省份province,城市city,channel销售类型)
common.get_dest_location_gid_inland=function($,contacts,tel,detail_address,customer,province,city,channel){

    //customer去除特殊字符/截取15位字符
    if (common.isNull(customer)!="") {
        customer = (common.excludeSpecial(customer)).substring(0,15);
    }
    var list=$.queryService.select("location")
    var return_gid=""
    var update_list=common.arrayList()
    if (channel=='DISTRIBUTION'){
        //表示分销,使用收货人+详细地址匹配运输点
        list.eq("attribute2",contacts)
        list.eq("description",detail_address)
        list=list.findAll()
        if (list.length==1){
            logmsg("length============1" + list.length)
            //如果匹配出一条数据，则直接返回目的地gid
            return_gid=list[0].location_gid
            //如果IS_ACTIVE字段不为Y则更新为Y
            if(list[0].is_active!='Y'){
                list[0].is_active='Y'
                update_list.add(list[0])
            }
        }else if(list.length>1){
            logmsg("length===========>1" + list.length)
            //如果匹配出多条数据,使用城市进行匹配
            var count=0
            for (var i = 0; i < list.length; i++) {
                var item=list[i];
                if (item.city==city){
                    count++
                    return_gid=item.location_gid
                    if(item.is_active!='Y'){
                        item.is_active='Y'
                        update_list.add(item)
                    }
                }
            }
            if (count>1){
                //使用城市匹配多个运输点,继续使用省份匹配
                count=0
                for (var i = 0; i < list.length; i++) {
                    var item=list[i];
                    if (item.province==province){
                        count++
                        return_gid=item.location_gid
                        if(item.is_active!='Y'){
                            item.is_active='Y'
                            update_list.add(item)
                        }
                    }
                }
                if (count>1){
                    //使用签收人依然匹配多个运输点,使用联系电话匹配
                    count=0
                    for (var i = 0; i < list.length; i++) {
                        var item=list[i];
                        if (!common.isNullOrEmpty(tel) && item.attribute3==tel){
                            count++
                            return_gid=item.location_gid
                            if(item.is_active!='Y'){
                                item.is_active='Y'
                                update_list.add(item)
                            }
                        }
                    }
                }else if(count==0){
                    return_gid=list[0].location_gid
                    if(list[0].is_active!='Y'){
                        list[0].is_active='Y'
                        update_list.add(list[0])
                    }
                }else if(count==0){
                    return_gid=list[0].location_gid
                    if(list[0].is_active!='Y'){
                        list[0].is_active='Y'
                        update_list.add(list[0])
                    }
                }

            }else if(count==0){
                return_gid=list[0].location_gid
                if(list[0].is_active!='Y'){
                    list[0].is_active='Y'
                    update_list.add(list[0])
                }
            }
        }else{
            logmsg("length============0" + list.length)
            //没有匹配到数据,使用客户名称+收货城市+收货人+序号新增运输点
            var insert_map=common.hashMap()
            var location_xid=(common.isNullOrEmpty(customer)?"":customer+"_")+(common.isNullOrEmpty(city)?"":city+"_")+(common.isNullOrEmpty(contacts)?"":contacts)
            if (!common.isNullOrEmpty(location_xid)){
                var locations=$.queryService.select("location").eq("location_xid",location_xid).findAll()
                if (locations.length){
                    //已存在此运输点
                    location_xid+="-"+$.businessNumberService.generateByCode("order_release_line_xid");
                }
                //构造插入map
                insert_map.put("location_gid","TRINA."+location_xid)
                insert_map.put("location_xid",location_xid)
                insert_map.put("location_name",location_xid)
                insert_map.put("attribute2",common.isNullOrEmpty(contacts)?null:contacts)
                insert_map.put("attribute3",common.isNullOrEmpty(tel)?null:tel)
                insert_map.put("description",common.isNullOrEmpty(detail_address)?null:detail_address)
                insert_map.put("province_code",common.isNullOrEmpty(province)?null:province)
                insert_map.put("province",common.isNullOrEmpty(province)?null:province)
                insert_map.put("city",common.isNullOrEmpty(city)?null:city)
                insert_map.put("attribute5",'客商')
                insert_map.put("country_code3_gid",'CN')
                insert_map.put("attribute10",'CN')
                insert_map.put("time_zone_gid",'Asia/Shanghai')
                insert_map.put("is_active",'Y')
                insert_map.put("zone4",'GLOBAL')
                $.queryService.insert("location",insert_map)
                return_gid="TRINA."+location_xid

                var location_role_profile_sql = "INSERT INTO location_role_profile "
                    +"(location_gid,"
                    +" LOCATION_ROLE_GID,"
                    +" DOMAIN_NAME,"
                    +" INSERT_USER,"
                    +" INSERT_DATE)"
                    +" VALUES"
                    +"('"+ return_gid +"',"
                    +" 'SHIPFROM/SHIPTO',"
                    +" 'TRINA',"
                    +" 'TRINA.PC',"
                    +" SYSDATE-1/3)"
                logmsg("location_role_profile_sql==========" + location_role_profile_sql);
                $.queryService.jdbcTemplate.update(location_role_profile_sql);
            }

        }
    }else if(channel=='UTILITY'){
        //表示直销,使用详细地址匹配运输点,匹配到则返回任一条
        if (!common.isNullOrEmpty(detail_address)){
            list.eq("description",detail_address)
            list=list.findAll()
            if (list.length==1){
                logmsg("length============1" + list.length)
                //如果匹配出一条数据，则直接返回目的地gid
                return_gid=list[0].location_gid
                //如果IS_ACTIVE字段不为Y则更新为Y
                if(list[0].is_active!='Y'){
                    list[0].is_active='Y'
                    update_list.add(list[0])
                }
            }else if(list.length>1){
                //使用详细地址匹配到多个运输点,继续使用城市匹配运输点
                var count=0
                for (var i = 0; i < list.length; i++) {
                    var item=list[i];
                    if (item.city==city){
                        count++
                        return_gid=item.location_gid
                        if(item.is_active!='Y'){
                            item.is_active='Y'
                            update_list.add(item)
                        }
                    }
                }
                if (count>1){
                    //使用城市匹配多个运输点,继续使用省份匹配
                    count=0
                    for (var i = 0; i < list.length; i++) {
                        var item=list[i];
                        if (item.province==province){
                            count++
                            return_gid=item.location_gid
                            if(item.is_active!='Y'){
                                item.is_active='Y'
                                update_list.add(item)
                            }
                        }
                    }
                    if (count>1){
                        //使用省份依然匹配多个运输点,使用签收人匹配
                        count=0
                        for (var i = 0; i < list.length; i++) {
                            var item=list[i];
                            if (item.attribute2==contacts){
                                count++
                                return_gid=item.location_gid
                                if(item.is_active!='Y'){
                                    item.is_active='Y'
                                    update_list.add(item)
                                }
                            }
                        }
                        if (count>1){
                            //使用签收人依然匹配多个运输点,使用联系电话匹配
                            count=0
                            for (var i = 0; i < list.length; i++) {
                                var item=list[i];
                                if (!common.isNullOrEmpty(tel) && item.attribute3==tel){
                                    count++
                                    return_gid=item.location_gid
                                    if(item.is_active!='Y'){
                                        item.is_active='Y'
                                        update_list.add(item)
                                    }
                                }
                            }
                        }else if(count==0){
                            return_gid=list[0].location_gid
                            if(list[0].is_active!='Y'){
                                list[0].is_active='Y'
                                update_list.add(list[0])
                            }
                        }
                    }else if(count==0){
                        return_gid=list[0].location_gid
                        if(list[0].is_active!='Y'){
                            list[0].is_active='Y'
                            update_list.add(list[0])
                        }
                    }

                }else if(count==0){
                    return_gid=list[0].location_gid
                    if(list[0].is_active!='Y'){
                        list[0].is_active='Y'
                        update_list.add(list[0])
                    }
                }
            }
        }

    }else{
        //其他情况
    }

    //如果IS_ACTIVE字段不为Y则更新为Y
    if(update_list.length>1){
        $.queryService.batchUpdate("location", update_list,"IS_ACTIVE")
    }else if (update_list.length == 1) {
        $.queryService.createUpdate("location").eq("location_gid",update_list[0].location_gid).set("is_active","Y").update();
    }
    return return_gid

}
//订舱委托单查看箱型箱量
actions.look_box_quantity_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    //构造panel的空数组数据
    var list=$.queryService.select("box_volume_line").eq("order_base_gid",row.order_base_gid).orderBy("insert_date", "DESC").findAll();

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'look_box_quantity_open_panel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'look_box_quantity_open_panel.showDialog',
        'rawEventData': 'data'
    }))
}
//更新了托盘数重新计算运单费用
common.recalculate_shipment_cost=function ($,shipment_gid) {
    logmsg("=======重新计算运单费用开始")
    var sql1="UPDATE SHIPMENT_COST" +
        "   SET (COST, COST_BASE) =" +
        "       (SELECT CHARGE_AMOUNT *" +
        "               (SELECT TOTAL_SHIP_UNIT_COUNT + 1" +
        "                  FROM SHIPMENT" +
        "                 WHERE SHIPMENT_GID ='"+shipment_gid+"' )," +
        "               CHARGE_AMOUNT_BASE *" +
        "               (SELECT TOTAL_SHIP_UNIT_COUNT + 1" +
        "                  FROM SHIPMENT" +
        "                 WHERE SHIPMENT_GID = '"+shipment_gid+"')" +
        "          FROM RATE_GEO_COST" +
        "         WHERE RATE_GEO_COST_SEQ =" +
        "               (SELECT RATE_GEO_COST_SEQ" +
        "                  FROM SHIPMENT_COST" +
        "                 WHERE SHIPMENT_GID IN" +
        "                       (SELECT SHIPMENT_GID" +
        "                          FROM SHIPMENT" +
        "                         WHERE SHIPMENT_GID = '"+shipment_gid+"')" +
        "                   AND COST > 0" +
        "                   AND RATE_GEO_COST_SEQ IS NOT NULL))" +
        " WHERE SHIPMENT_COST_SEQNO IN" +
        "       (SELECT SHIPMENT_COST_SEQNO" +
        "          FROM SHIPMENT_COST" +
        "         WHERE SHIPMENT_GID IN" +
        "               (SELECT SHIPMENT_GID" +
        "                  FROM SHIPMENT" +
        "                 WHERE SHIPMENT_GID = '"+shipment_gid+"')" +
        "           AND COST > 0" +
        "           AND RATE_GEO_COST_SEQ IS NOT NULL)";
    logmsg("=========sql1为"+sql1)
    $.queryService.jdbcTemplate.update(sql1)
    var sql2="UPDATE SHIPMENT" +
        "   SET (TOTAL_ACTUAL_COST, TOTAL_ACTUAL_COST_BASE, ATTRIBUTE_CURRENCY2) =" +
        "       (SELECT CHARGE_AMOUNT * (SELECT TOTAL_SHIP_UNIT_COUNT" +
        "                                  FROM SHIPMENT" +
        "                                 WHERE SHIPMENT_GID = '"+shipment_gid+"')," +
        "               CHARGE_AMOUNT_BASE *" +
        "               (SELECT TOTAL_SHIP_UNIT_COUNT" +
        "                  FROM SHIPMENT" +
        "                 WHERE SHIPMENT_GID = '"+shipment_gid+"')," +
        "               CHARGE_AMOUNT * (SELECT TOTAL_SHIP_UNIT_COUNT" +
        "                                  FROM SHIPMENT" +
        "                                 WHERE SHIPMENT_GID = '"+shipment_gid+"')" +
        "          FROM RATE_GEO_COST" +
        "         WHERE RATE_GEO_COST_SEQ =" +
        "               (SELECT RATE_GEO_COST_SEQ" +
        "                  FROM SHIPMENT_COST" +
        "                 WHERE SHIPMENT_GID IN" +
        "                       (SELECT SHIPMENT_GID" +
        "                          FROM SHIPMENT" +
        "                         WHERE SHIPMENT_GID = '"+shipment_gid+"')" +
        "                   AND COST > 0" +
        "                   AND RATE_GEO_COST_SEQ IS NOT NULL))" +
        " WHERE SHIPMENT_GID = '"+shipment_gid+"'";
    logmsg("=========sql2为"+sql2)
    $.queryService.jdbcTemplate.update(sql2)
    var sql3="UPDATE SHIPMENT" +
        "   SET (TOTAL_WEIGHTED_COST,TOTAL_WEIGHTED_COST_BASE) =" +
        "       (SELECT CHARGE_AMOUNT *" +
        "               (SELECT TOTAL_SHIP_UNIT_COUNT " +
        "                  FROM SHIPMENT" +
        "                 WHERE SHIPMENT_GID = '"+shipment_gid+"')," +
        "               CHARGE_AMOUNT_BASE *" +
        "               (SELECT TOTAL_SHIP_UNIT_COUNT " +
        "                  FROM SHIPMENT" +
        "                 WHERE SHIPMENT_GID = '"+shipment_gid+"')" +
        "          FROM RATE_GEO_COST" +
        "         WHERE RATE_GEO_COST_SEQ =" +
        "               (SELECT RATE_GEO_COST_SEQ" +
        "                  FROM SHIPMENT_COST" +
        "                 WHERE SHIPMENT_GID IN" +
        "                       (SELECT SHIPMENT_GID" +
        "                          FROM SHIPMENT" +
        "                         WHERE SHIPMENT_GID = '"+shipment_gid+"')" +
        "                   AND COST > 0" +
        "                   AND RATE_GEO_COST_SEQ IS NOT NULL))" +
        " WHERE SHIPMENT_GID = '"+shipment_gid+"'";
    logmsg("=========sql3为"+sql3)
    $.queryService.jdbcTemplate.update(sql3)
    logmsg("=======重新计算运单费用结束")
}

//打开订舱委托记录的panel
actions.BookingOperateLogOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    //构造panel的空数组数据
    var list=$.queryService.select("booking_operate_log").eq("order_base_gid",row.order_base_gid).orderBy("insert_date", "DESC").findAll();

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'BookingOperateLogOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'BookingOperateLogOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}
common.sort_by_gpi=function ($,line_list) {
    var map_group = common.hashMap();
    var list_other = common.arrayList();

    for(var i=0; i<line_list.length; i++){
        var gpi_no = line_list[i].gpi_no;
        var gpi_list = common.isNullOrEmpty(gpi_no)?common.arrayList():gpi_no.split('-');
        if(gpi_list.length <= 4){
            list_other.add(line_list[i])
        }else if(gpi_list.length == 5){
            //四个-的情况
            if(!map_group.get(gpi_no)){
                line_list[i].put("sort","00000");
                var list = common.arrayList();
                list.add(line_list[i])
                map_group.put(gpi_no,list)
            }else{
                line_list[i].put("sort","00000");
                map_group.get(gpi_no).add(line_list[i])
            }
        }else{
            var sss = gpi_list[0]+'-'+gpi_list[1]+'-'+gpi_list[2]+'-'+gpi_list[3]+'-'+gpi_list[4];
            if(!map_group.get(sss)){
                line_list[i].put("sort",common.PrefixInteger(gpi_list[gpi_list.length-1],5));
                var list = common.arrayList();
                list.add(line_list[i])
                map_group.put(sss,list)
            }else{
                line_list[i].put("sort",common.PrefixInteger(gpi_list[gpi_list.length-1],5));
                map_group.get(sss).add(line_list[i])
            }
        }
    }
    logmsg("=========map_group为"+common.toJson(map_group))
    map_group.forEach(function (key,list) {
        var n=list.size()
        for (var i = 0; i < n - 1; i++) {
            for (var j = 0; j < n - i - 1; j++) {
                var obj1 = list[j];
                var obj2 = list[j + 1];
                if (parseInt(obj1.sort) > parseInt(obj2.sort)){
                    list[j]=obj2;
                    list[j+1]=obj1;
                }
            }
        }
        list_other.addAll(list);
        logmsg("===list为"+common.toJson(list))
    })
    return list_other
}
//更新运单的attribute_date4
common.update_attribute_date4=function ($,shipment_gid) {
    logmsg("===========修改attribute_date4的运单为"+shipment_gid)
    var sql="update shipment ship1" +
        "   set ship1.attribute_date4 =" +
        "       (select ship2.attribute_date2 +" +
        "               (select (case" +
        "                         when (SELECT MIN(SOURCE_ZONE2)" +
        "                                 FROM X_LANE" +
        "                                WHERE SOURCE_LOCATION_GID =" +
        "                                      ship.SOURCE_LOCATION_GID" +
        "                                  AND DEST_LOCATION_GID =" +
        "                                      ship.DEST_LOCATION_GID" +
        "                                  AND SOURCE_ZONE1 = '时效基础数据'" +
        "                                  AND SOURCE_ZONE4 = '1') <> 0 then" +
        "                          (SELECT MIN(SOURCE_ZONE2)" +
        "                             FROM X_LANE" +
        "                            WHERE SOURCE_LOCATION_GID =" +
        "                                  ship.SOURCE_LOCATION_GID" +
        "                              AND DEST_LOCATION_GID = ship.DEST_LOCATION_GID" +
        "                              AND SOURCE_ZONE1 = '时效基础数据'" +
        "                              AND SOURCE_ZONE4 = '1')" +
        "                         else" +
        "                          (SELECT NVL(MIN(SOURCE_ZONE2), 0)" +
        "                             FROM X_LANE" +
        "                            WHERE SOURCE_CITY = l1.city" +
        "                              AND DEST_CITY = l2.city" +
        "                              AND SOURCE_ZONE1 = '时效基础数据'" +
        "                              AND SOURCE_ZONE4 = '1')" +
        "                       end)" +
        "                  from shipment ship" +
        "                  left join location l1" +
        "                    on l1.location_gid = ship.source_location_gid" +
        "                  left join location l2" +
        "                    on l2.location_gid = ship.dest_location_gid" +
        "                 where ship.shipment_gid = '"+shipment_gid+"')" +
        "          from shipment ship2" +
        "         where ship2.shipment_gid = '"+shipment_gid+"')" +
        " where ship1.shipment_gid ='"+shipment_gid+"'"
    logmsg("=====执行更新sql为"+sql)
    $.jdbcTemplate.update(sql)
    logmsg("修改attribute_date4结束")
}
//比较新老数据是否变化
//除了船名船次、目的港免堆期、预计开港、预计截港其他字段修改都会生成修改记录
common.compare_change=function ($,ol,nl,map,shipping_date_log_map) {
    var email_change_message=""
    map.forEach(function (key,value) {
        logmsg("========原"+value+"为"+ol[key])
        logmsg("========现"+value+"为"+nl[key])
        if (common.isNullOrEmpty(ol[key])&&common.isNullOrEmpty(nl[key])){

        }else{
            if ((common.isNullOrEmpty(ol[key])&&!common.isNullOrEmpty(nl[key]))|| (!common.isNullOrEmpty(ol[key])&&common.isNullOrEmpty(nl[key])) ||  ol[key].toString()!=nl[key].toString()){
                if (key=="actual_sail_time"){
                    shipping_date_log_map.put("is_atd_update","1")
                }else{
                    var key1="is_"+key+"_update"
                    shipping_date_log_map.put(key1,"1")
                }
                //给更新标识复制
                if (key!="m_vsl_voy" && key!="epo" && key!="epc"){
                    //这些字段不在cms报关接口中,所以邮件不拼接
                    if (key=="early_pickup_date" || key=='etd' || key=='actual_sail_time' || key=='eta' || key=='f_etd' || key=='f_eta' || key=='f_atd' ){
                        email_change_message+=value+"由"+(common.isNullOrEmpty(ol[key])?"空":common.formatDateTime(ol[key], "yyyy-MM-dd"))+"更新为"+(common.isNullOrEmpty(nl[key])?"空":common.formatDateTime(nl[key], "yyyy-MM-dd"))+";"
                    }else{
                        email_change_message+=value+"由"+(common.isNullOrEmpty(ol[key])?"空":ol[key])+"更新为"+nl[key]+";"
                    }
                }
            }
        }

    })
    return email_change_message
}

//更新对应订单和运单的船公司
common.update_or_sp_inspection_number=function ($,ob_gid_list,value) {
    logmsg("===========更新对应订单和运单船公司开始")
    if (!common.isNullOrEmpty(value)){
        $.queryService.createUpdate("order_release").in("ob_gid",ob_gid_list).set("inspection_number",value).update();
        $.queryService.createUpdate("shipment").in("order_base_gid",ob_gid_list).set("vessel_gid","TRINA."+value).update();
    }
    logmsg("===========更新对应订单和运单船公司结束")
}
