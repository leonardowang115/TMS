function logmsg(msg) {
    common.getLogger("booking_and_node_carrier_interface.js").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Hashing = Java.type("com.google.common.hash.Hashing");
var Charsets = Java.type("com.google.common.base.Charsets");
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");

var Url = Java.type("java.net.URL");
/*执行订舱委托的异步任务*/
tasks.carrier_booking_commission_task = function ($, taskContext, args) {
    var rows=args[0]
    try {
        common.build_booking_commission_jsonObject($, rows);
    } catch (e) {
        logmsg("承运商订舱委托接口报错为"+e)
    }
}

/*执行运输任务同步的异步任务*/
tasks.carrier_transport_sync_task = function ($, taskContext, args) {
    var rows=args[0]
    try {
        common.transport_task_synchronization($, rows);
    } catch (e) {
        logmsg("承运商运输任务接口报错为"+e)
    }
}
/*
* 1.接口名称:订舱委托同步
* 2.触发条件:生成订舱委托时触发
* */
common.build_booking_commission_jsonObject = function($,datas){
    logmsg("=======build_booking_commission_jsonObject=======" + datas)
    datas.forEach(function(data){
        var lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",data.id).findAll()
        var box_volume_lines=$.queryService.select("tm_box_volume_line").eq("order_base_id",data.id).findAll()
        if (lines.length>0){
            lines=create_order_base_lines($,lines)
        }else{
            lines=null
        }
        if (box_volume_lines.length>0){
            box_volume_lines=create_box_volume_lines($,box_volume_lines)
        }else{
            box_volume_lines=null
        }
        var c_map = common.hashMap(
            "sync_identifier",common.isNullOrEmpty(data.sync_identifier)?(data.push_carrier=='0'?"I":"D"):data.sync_identifier,  //同步标识
            "order_base_id",data.order_base_no, //基础订单编号
            "sales_area",data.sales_area, //销售区域
            "customer",data.customer, //客户名称
            "pi_number",data.pi_number, //PI No
            "port_of_departure",data.port_of_source_location_name, //起运港
            "destination_port",data.port_of_dest_location_name, //目的港
            "total_number",data.qty, //总数量
            "inco_term_gid",data.inco_term, //贸易条款
            "require_eta",common.isNullOrEmpty(data.require_eta)?null:common.formatDateTime(data.require_eta, 'yyyy-MM-dd HH:mm:ss'), //要求 ETA
            "require_etd",common.isNullOrEmpty(data.require_etd)?null:common.formatDateTime(data.require_etd, 'yyyy-MM-dd HH:mm:ss'), //要求 ETD
            "destination_port_free_date",data.destination_port_free_date,//目的港免箱期
            "booking_commission_date",common.isNullOrEmpty(data.booking_commission_date)?common.formatDateTime(common.now(), 'yyyy-MM-dd HH:mm:ss'):common.formatDateTime(data.booking_commission_date, 'yyyy-MM-dd HH:mm:ss'), //委托时间
            "servprov_gid",data.carrier, //承运商
            "attribute1",data.portofl__port_code,//起运港国际编码
            "attribute2",data.portofd__port_code,//目的港国际编码
            "attribute3",null,
            "attribute4",null,
            "attribute5",null,
            "line1",lines,
            "line2",box_volume_lines
        )
        var carrier=data.carrier
        var json = common.toJson(c_map)
        logmsg("===========承运商为"+carrier)
        if (!common.isNullOrEmpty(carrier)){
            var sys_cfg = $.queryService.select("md_system_query").eq("name", carrier).find(); // 查询数据
            if(!common.isNullOrEmpty(sys_cfg)){
                //找到对应的承运商配置以及接口配置
                var sys_line_cfg = $.queryService.select("md_interface_management").eq("system_id", sys_cfg.id).eq("code", "booking_commission").eq("is_active","1").find();
                if(!common.isNullOrEmpty(sys_line_cfg)){
                    //找到有效的订舱委托接口才继续往下走
                    logmsg("==订舱委托调用承运商入参为:"+json)
                    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                    var result=adapterProtocolService.output(null, sys_line_cfg.adapter_protocol_code, c_map);
                    result=JSON.parse(result)
                    var interface_log_map=common.hashMap();
                    if (result.code=='200'){
                        interface_log_map.put("interface_status","10");	//接口状态-正常
                        $.queryService.createUpdate("tm_order_base").eq("id",data.id)
                            .set("push_carrier", "1").update()
                    }else{
                        interface_log_map.put("error_message",result.msg);	//异常信息
                        interface_log_map.put("interface_status","20");	//接口状态-异常
                    }
                    interface_log_map.put("interface_code","booking_commission_sync_carrier");	//接口代码
                    interface_log_map.put("interface_name","订舱委托同步承运商接口");	//接口描述
                    interface_log_map.put("interface_type","HTTP");	//接口类型
                    interface_log_map.put("external_system",carrier+"系统");	//外部系统
                    interface_log_map.put("interface_way","发起");	//接口方式
                    interface_log_map.put("request_data",json);	//请求报文
                    interface_log_map.put("response_data",common.toJson(result));	//响应报文
                    interface_log_map.put("insert_user","DEFAULT.EDI");	//接口插入用户
                    $.queryService.insert("tm_interface_log",interface_log_map);
                }
            }
        }

    })


}
//组装基础订单明细数据
function create_order_base_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("line_number",line.order_base_line_no)
        map.put("source_location_gid",line.source_location_name)
        map.put("original_location",line.ori_receiving_warehouse)
        map.put("source_province",line.source_location_province)
        map.put("source_city",line.source_location_city)
        map.put("source_destination",line.source_destination)
        map.put("dest_location_gid",line.dest_location_id)
        map.put("dest_location_name",line.dest_location_name)
        map.put("receiving_province",line.dest_location_province)
        map.put("receiving_city",line.dest_location_city)
        map.put("destination",line.dest_location_detail)
        map.put("lot_no",line.lot_no)
        map.put("ctr",line.ctr)
        map.put("type",line.product_code)
        map.put("power",line.power)
        map.put("qty",line.qty)
        map.put("qty_per_pallet",line.qty_per_pallet)
        map.put("pallets",line.pallets)
        map.put("attribute1",line.gpi_no)
        map.put("attribute2",null)
        map.put("attribute3",null)
        map.put("attribute4",null)
        map.put("attribute5",null)
        list.add(map)
    })
    return list
}
//组装基础订单箱型箱量明细数据
function create_box_volume_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("container_mode",line.container_mode)
        map.put("container_quantity",line.container_quantity)
        list.add(map)
    })
    return list
}

//承运商调用订舱委托、运输任务公共接口
/*
common.serv_booking_commission_api=function ($,url,json,authorization,tenant_id,type,tsl_clientid,tsl_clientsecret){
    var myresult=null
    logmsg("=====请求链接为"+url)
    logmsg("=====请求参数为"+json)
    logmsg("=====请求参数授权为"+authorization)
    logmsg("=====请求参数id为"+tenant_id)
    logmsg("=====请求参数类型为"+type)
    logmsg("=====请求参数tsl_clientid为"+tsl_clientid)
    logmsg("=====请求参数tsl_clientsecret为"+tsl_clientsecret)
    if (type && type=='1'){
        myresult=common.httpRequest
            .post(url)
            .bodyText(json, 'application/json', 'UTF-8')
            //.header("Content-Type", "application/json")
            .header("Authorization", authorization)
            .header("tenant-id", tenant_id)
            .header("tsl-clientid", tsl_clientid)
            .header("tsl-clientsecret", tsl_clientsecret)
            .timeout(30000) // 调用别人的接口，都需要设置超时任务
            .send()
    }else if(type && type=='2'){
        myresult=common.httpRequest
            .post(url)
            .bodyText(json, 'application/json', 'UTF-8')
            //.header("Content-Type", "application/json")
            .header("Authorization",authorization)
            .header("tsl-clientid", tsl_clientid)
            .header("tsl-clientsecret", tsl_clientsecret)
            .timeout(30000) // 调用别人的接口，都需要设置超时任务
            .send()

    }else{
        myresult=common.httpRequest
            .post(url)
            .bodyText(json, 'application/json', 'UTF-8')
            //.header("Content-Type", "application/json")
            .header("tsl-clientid", tsl_clientid)
            .header("tsl-clientsecret", tsl_clientsecret)
            .timeout(30000) // 调用别人的接口，都需要设置超时任务
            .send()
    }
    myresult.contentType("application/json")
    myresult.charset("utf-8")
    myresult=JSON.parse(myresult.bodyText())
    return myresult
}
*/


/*
* 1.接口名称:订舱结果反馈(订舱确认)
* 2.触发方式:接口调用触发
* */
httpHandlers.booking_commission_feedback = function ($, httpRequest, httpResponse) {
    logmsg("==========booking_commission_feedback====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    var token=httpRequest.getHeader("token")
    var agent_name=httpRequest.getHeader("agent_name")
    common.carrier_interface_check_token($,agent_name,token,"booking_commission_feedback")

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //构造日志map
    var interface_log_map = common.hashMap();

    try {
        // 校验接收的数据的条数
        if (common.isNullOrEmpty(json_list)) {
            throw '未接收到数据'
        }
        //2、从body中获取字段
        var error=""
        json_list.forEach(function(item){
            item = JSON.parse(item)
            //校验入参数据
            try {
                //必填项、基本数据校验
                common.check_booking_commission_feedback_params($, item)
                //构造入参和aux
                var order_base_map = createOrderBaseMap($,item);
                var new_rows=common.arrayList()
                new_rows.add(order_base_map.row)
                common.tm_ob_update_progress($,new_rows,order_base_map.aux,"fob_interface")
            } catch (e) {
                error+=e
            }
        })
        if (!common.isNullOrEmpty(error)){
            throw error
        }
        //构造返回数据
        interface_log_map.put("interface_status","10");	//接口状态-正常
        responseData.setCode("200");
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    } catch (e) {
        //构造返回数据
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode("500");
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    //插入日志表2
    interface_log_map.put("interface_code","booking_commission_feedback");	//接口代码
    interface_log_map.put("interface_name","订舱结果反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SCP");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
    logmsg("==========deliveryPlanSync====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.booking_commission_feedback.user = 'DEFAULT.EDI'

//订舱结果接口数据校验
common.check_booking_commission_feedback_params= function($,item){
    if(common.isNullOrEmpty(item.order_base_id)){
        throw '基础订单编号为空'
    }else if(common.isNullOrEmpty(item.booking_no)){
        throw '订舱号为空'
    }else if(common.isNullOrEmpty(item.bl_no)){
        throw '提单号为空'
    }else if(common.isNullOrEmpty(item.port_of_load_location_gid)){
        throw '起运港港口代码为空'
    }else if(common.isNullOrEmpty(item.port_of_departure)){
        throw '起运港港口名称为空'
    }else if(common.isNullOrEmpty(item.port_of_dis_location_gid)){
        throw '目的港港口代码为空'
    }else if(common.isNullOrEmpty(item.destination_port)){
        throw '目的港港口名称为空'
    }else if(common.isNullOrEmpty(item.inspection_number_code)){
        throw '船公司代码为空'
    }else if(common.isNullOrEmpty(item.inspection_number)){
        throw '船公司名称为空'
    }else if(common.isNullOrEmpty(item.m_vsl_voy)){
        throw '船名船次为空'
    }else if(common.isNullOrEmpty(item.destination_port_free_date)){
        throw '目的港免箱期为空'
    }else if(common.isNullOrEmpty(item.etd)){
        throw '预计开船日期为空'
    }else if(common.isNullOrEmpty(item.eta)){
        throw '预计到港日期为空'
    }else if(common.isNullOrEmpty(item.epo)){
        throw '预计开港日期为空'
    }else if(!common.isNullOrEmpty(item.multimodal_transport)){
        var count=$.queryService.select("choice").eq("category","multimodal_transport").eq("value",item.multimodal_transport).count()
        if(count<=0){
            throw item.multimodal_transport+'不存在的多式联运,请检查'
        }
    }
}
//构造订舱确认map
function createOrderBaseMap($,item) {
    var return_map=common.hashMap()
    var order_base_map=common.hashMap()
    order_base_map.put("order_base_no",item.order_base_id)
    var list=  $.queryService.select("tm_order_base").eq("order_base_no",item.order_base_id).findAll()
    if (list.length<=0){
        throw '基础订单号为'+item.order_base_id+'的订单在系统中不存在,请检查'
    }else{
        order_base_map=list[0]
    }

    //23-03-15 gaoyang 增加校验-订舱提单号不能重复
    if (!common.isNullOrEmpty(item.booking_no)) {
        var check_booking_no_sql = "select count(1) as countt from tri_tm_order_base where booking_no = '"+ item.booking_no +"' and order_base_no <> '"+ list[0].order_base_no +"'";
        logmsg("=======check_booking_no_sql========" + check_booking_no_sql);
        var check_booking_no_list = $.queryService.jdbcTemplate.queryForList(check_booking_no_sql)
        if (check_booking_no_list[0].countt > 0) {
            throw '填写的订舱号['+ item.booking_no +']已存在于其他基础订单'
        }
    }
    if (!common.isNullOrEmpty(item.bl_no)) {
        var check_bl_no_sql = "select count(1) as countt from tri_tm_order_base where bl_no = '"+ item.bl_no +"' and order_base_no <> '"+ list[0].order_base_no +"'";
        logmsg("=======check_bl_no_sql========" + check_bl_no_sql);
        var check_bl_no_list = $.queryService.jdbcTemplate.queryForList(check_bl_no_sql)
        if (check_bl_no_list[0].countt > 0) {
            throw '填写的提单号['+ item.bl_no +']已存在于其他基础订单'
        }
    }

    var aux=common.hashMap()
    aux.put("event_date",common.now())
    aux.put("shipowner",item.inspection_number_code)
    aux.put("m_vsl_voy",item.m_vsl_voy)
    aux.put("f_vsl_voy",item.f_vsl_voy)
    aux.put("bl_no",item.bl_no)
    aux.put("booking_no",item.booking_no)
    aux.put("etd",item.etd==null?null:common.parseDateTime(item.etd, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("destination_port_free_date",item.destination_port_free_date)
    aux.put("estimated_pack_time",item.early_pickup_date==null?null:common.parseDateTime(item.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("eta",item.eta==null?null:common.parseDateTime(item.eta, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("epo",item.epo==null?null:common.parseDateTime(item.epo, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("epc",item.epc==null?null:common.parseDateTime(item.epc, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("remark",item.booking_remark)
    aux.put("multimodal_transport",item.multimodal_transport)
    aux.put("bl_event_code","booking_confirmed")
    aux.put("port_of_dest_location_name",item.port_of_dis_location_gid)
    return_map.put("row",order_base_map)
    return_map.put("aux",aux)
    return return_map
}

/*承运商接口校验token*/
common.carrier_interface_check_token=function ($,agent_name,token,line_code){
    var sys_cfg = $.queryService.select("md_system_query").eq("code", agent_name).eq("token",token).find(); // 查询数据
    if (!sys_cfg) {
        throw  "未配置的系统,请检查";
    }else if (sys_cfg.is_active == "0") {
        throw "外部系统未激活";
    }else {
        var sys_line_cfg = $.queryService.select("md_interface_management").eq("system_id", sys_cfg.id).eq("code",line_code).find();
        if (!sys_line_cfg) {
            throw  "未配置接口明细";
        }else if (sys_line_cfg.is_active == "0") {
            throw  "接口明细未激活";
        }
    }
}


/*
* 1.接口名称: 运输节点接口
* 2.触发条件: 承运商调用节点接口
* */
httpHandlers.transportation_node = function($, httpRequest, httpResponse) {
    logmsg("==========transportation_node====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    var token=httpRequest.getHeader("token")
    var agent_name=httpRequest.getHeader("agent_name")
    common.carrier_interface_check_token($,agent_name,token,"transportation_node")

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //构造日志map
    var interface_log_map = common.hashMap();

    try {
        // 校验接收的数据的条数
        if (common.isNullOrEmpty(json_list)) {
            throw '未接收到数据'
        }
        //2、从body中获取字段
        var error=""
        var shipment_list=common.arrayList()
        json_list.forEach(function(item){
            item = JSON.parse(item)
            logmsg("=========item==========" + common.toJson(item))

            //校验入参数据
            try {
                //必填项、基本数据校验
                common.check_transportation_node_params($,item)
                var shipment=$.queryService.select("tm_shipment").eq("shipment_no",item.shipment_id).find()
                if(common.isNullOrEmpty(shipment)){
                   throw '使用运单号'+item.shipment_id+"未查询到运单,请联系管理员"
                }
                //构造入参和aux
                var map = create_transport_node_list($,item,shipment.shipment_type,shipment.order_type);
                logmsg("=========map==========" + map)

                shipment_list.add(map)
                logmsg("=========shipment_list==========" + shipment_list)

            } catch (e) {
                error+=e
                logmsg("=========构造节点报错"+e)
            }
        })
        if (!common.isNullOrEmpty(error)){
            throw error
        }
        logmsg("=======承运商接口的运单信息为"+common.toJson(shipment_list))
        common.tm_sp_update_progress_for_carrier_interface($, shipment_list,'fob_interface');
        //构造返回数据
        interface_log_map.put("interface_status","10");	//接口状态-正常
        responseData.setCode("200");
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    } catch (e) {
        //构造返回数据
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode("500");
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    interface_log_map.put("interface_code","transportation_node");	//接口代码
    interface_log_map.put("interface_name","承运商节点反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SCP");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
    logmsg("==========deliveryPlanSync====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.transportation_node.user = 'DEFAULT.EDI'

//运输节点反馈
common.check_transportation_node_params= function($,item){
    if(common.isNullOrEmpty(item.sync_identifier)){
        throw '同步标识为空'
    }else if(common.isNullOrEmpty(item.order_base_id)){
        throw '基础订单号为空'
    }else if(common.isNullOrEmpty(item.shipment_id)){
        throw '运单号为空'
    }
}
//构造运单节点map
function create_transport_node_list($,item,shipment_type,order_type) {
    //节点列表信息
    var result_map=common.hashMap()
    var nodes_list=common.arrayList()
    item.node_list.forEach(function (aux) {
        var node_map=common.hashMap()
        node_map.put("event_date",aux.event_date);
        if (aux.bl_event_code_simple=='TVD'){//派车
            if (shipment_type=='2'){
                node_map.put("truck_no",aux.car_number)
                node_map.put("driver_name",aux.driver)
                node_map.put("driver_tel",aux.driver_tel)
                node_map.put("ship_event_code","truck_vehicle_dispatching")
                node_map.put("early_pickup_date",common.parseDateTime(aux.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='EED'){ //已提空箱
            if (shipment_type=='2'){
                node_map.put("ship_event_code","empty_equipment_dispatched")
                node_map.put("container_no",aux.containerno)
                node_map.put("seal_no",aux.lead_seal_number)
                node_map.put("empty_container_address",aux.pickup_empty_box_place)
                node_map.put("empty_container_finish_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='TA'){ //已到厂
            if (shipment_type=='2'){
                node_map.put("ship_event_code","truck_arrive")
                node_map.put("actual_arrival_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='TD'){ //仓库已发货
            if (shipment_type=='2'){
                node_map.put("ship_event_code","truck_departure")
                node_map.put("local_atd",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
            }
        }else if(aux.bl_event_code_simple=='TE'){ //进港(到目的地)
            if (shipment_type=='2' || shipment_type=='3'){
                node_map.put("ship_event_code","truck_entry")
                node_map.put("local_ata",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                if(!common.isNullOrEmpty(aux.dest_image_addr)){
                    node_map.put("dest_image_addr",common.get_code_by_url($,aux.dest_image_addr))
                }
            }
        }else if(aux.bl_event_code_simple=='EF'){ //异常反馈
            node_map.put("ship_event_code","exception_feedback")
            node_map.put("exception_type",aux.exception_type)
            node_map.put("exception_description",aux.exception_description)
            node_map.put("exception_image_addr",common.get_code_by_url($,aux.exception_image_addr))
        }else if(aux.bl_event_code_simple=='CS'){ //仓库/客户签收
            //签收节点仅仅更新文件，不处理节点
            /*if (parcel_zone!='海外组件' && parcel_zone!='海外料件'){
                node_map.put("bl_event_code","customer_signature")
                node_map.put("customer_sign_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("pod_file",common.save_file_to_pod($,"TRINA."+item.shipment_id,aux.sign_image_addr,aux.sign_number,aux.event_date))
                node_map.put("sign_number",aux.sign_number)
            }*/
            common.save_file_to_pod($,item.shipment_id,aux.sign_image_addr,aux.sign_number,aux.event_date,order_type)
            //明细仅做标记
            var event_update_map=common.hashMap()
            event_update_map.put("current_code","签收/回单上传");
            event_update_map.put("data_source","fob_interface");
            event_update_map.put("shipment_no",item.shipment_id);
            $.queryService.insert("tm_shipment_event",event_update_map);

        }else if(aux.bl_event_code_simple=='AE'){ //装船完成
            if (shipment_type=='3'){
                node_map.put("ship_event_code","loaded_on_vessel")
                node_map.put("actual_shipment_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }
        }else if(aux.bl_event_code_simple=='VD'){ //开船
            if (shipment_type=='3'){
                node_map.put("ship_event_code","vessel_departure")
                node_map.put("actual_sail_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }
        }else if(aux.bl_event_code_simple=='VA'){ //到达目的港
            if (shipment_type=='3'){
                node_map.put("ship_event_code","vessel_arrival")
                node_map.put("actual_arrive_port_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }

        }else if(aux.bl_event_code_simple=='CC'){ //清关完成
            if (shipment_type=='3'){
                node_map.put("ship_event_code","customs_clearance")
                node_map.put("actual_clearance_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }

        }else if(aux.bl_event_code_simple=='OG'){ //已提重箱
            if (shipment_type=='3'){
                node_map.put("ship_event_code","out_gate")
                node_map.put("destination_pickup_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }

        }else if(aux.bl_event_code_simple=='EC'){ //已还箱
            if (shipment_type=='3'){
                node_map.put("ship_event_code","empty_committed")
                node_map.put("back_empty_box_time",common.parseDateTime(aux.event_date, 'yyyy-MM-dd HH:mm:ss'))
                node_map.put("is_second_pass",aux.is_second_pass)
                node_map.put("longitude",aux.longitude)
                node_map.put("latitude",aux.latitude)
                node_map.put("addr_description",aux.addr_description)
                node_map.put("remark",aux.remark)
            }
        }
        if (!common.isNullOrEmpty(node_map["ship_event_code"])){
            nodes_list.add(node_map)
        }
    })
    var ship_list=$.queryService.select("tm_shipment").eq("shipment_no",item.shipment_id).findAll()
    if (ship_list.length>0){
        result_map=ship_list[0]
        result_map.put("traceDetails",nodes_list)
    }else{
        throw item.shipment_id+'的运单在系统中不存在,请检查'
    }
    logmsg("==========组装的map"+common.toJson(result_map))
    return result_map
}
//根据url获取code
common.get_code_by_url=function ($,file_url) {
    var file_url_list = file_url.toString().split("|");
    var imgs ="";
    // 1、接收到图片url
    var UUID = Java.type("java.util.UUID");
    //图片流数组
    var bytes = common.arrayList();
    var names = common.arrayList();
    for (var i = 0; i < file_url_list.length; i++) {
        var urlpath = file_url_list[i];
        var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
        var filenamelist = common.arrayList();
        filenamelist = urlpath.split("/");
        var filename = filenamelist[filenamelist.length - 1];
        var ft = filename.split(".")[1];
        var code = fileid+"."+ft;
        var external_code = fileid+"."+ft;

        var url = new Url(urlpath);
        //打开url链接
        var conn = url.openConnection();
        conn.setDoOutput(true);
        conn.setDoInput(true);
        conn.setConnectTimeout(80000);
        conn.setReadTimeout(80000);
        conn.setUseCaches(false);
        conn.connect();
        //s输入流
        var inStream = conn.getInputStream();
        var count = conn.getContentLength();
        var contentType = conn.getContentType();
        var ByteArrayType = Java.type("byte[]");
        var byte = new ByteArrayType(1024);
        var out = new ByteArrayOutputStream(1024);
        var size = 0;
        while ((size = inStream.read(byte)) != -1) {
            out.write(byte, 0, size);
        }
        var map =common.hashMap();
        map.put("code",code);
        map.put("data",out.toByteArray());
        $.queryService.insert("document_storage",map);
        logmsg("=========map========" + map)
        var document1 =common.hashMap();
        document1.put("code",code);
        document1.put("external_code",external_code);
        document1.put("filename",filename);
        document1.put("mime",contentType);
        document1.put("size",out.toByteArray().length);
        $.queryService.insert("document",document1);
        logmsg("=========document1========" + document1);
        imgs = common.isNullOrEmpty(imgs)?code:(imgs+ '|' + code)
    }
    return imgs
}
//承运商文件url保存到回单上
common.save_file_to_pod=function ($,shipment_no,file_url,sign_number,event_date,parcel_zone) {
    // 1、接收到图片url
    var UUID = Java.type("java.util.UUID");
    //图片流数组
    var bytes = common.arrayList();
    var names = common.arrayList();
    var file_url_list = file_url.toString().split("|");
    logmsg("=========file_url_list=========" + file_url_list)
    var imgs ="";
    for (var i = 0; i < file_url_list.length; i++) {
        var urlpath = file_url_list[i];
        var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
        var filenamelist = common.arrayList();
        filenamelist = urlpath.split("/");
        logmsg("=========filenamelist=========" + filenamelist)
        //var filename = filenamelist[filenamelist.length - 1];
        var filename = "提单文件_00"+(i+1)+".jpg"
        logmsg("=========filename=========" + filename)
        var ft = filename.split(".")[1];
        //var code = fileid+"."+(common.isNullOrEmpty(ft)?"jpg":ft);
        var code = fileid+"提单文件_00"+(i+1)+".jpg"
        //var external_code = fileid+"."+(common.isNullOrEmpty(ft)?"jpg":ft);
        var external_code = fileid+"提单文件_00"+(i+1)+".jpg"

        var url = new Url(urlpath);
        //打开url链接
        var conn = url.openConnection();
        conn.setDoOutput(true);
        conn.setDoInput(true);
        conn.setConnectTimeout(80000);
        conn.setReadTimeout(80000);
        conn.setUseCaches(false);
        conn.connect();
        //s输入流
        var inStream = conn.getInputStream();
        var count = conn.getContentLength();
        var contentType = conn.getContentType();
        var ByteArrayType = Java.type("byte[]");
        var byte = new ByteArrayType(1024);
        var out = new ByteArrayOutputStream(1024);
        var size = 0;
        // var titles = pics[i].split(".");
        //读文本到最后一行为-1时，退出
        while ((size = inStream.read(byte)) != -1) {
            out.write(byte, 0, size);
        }
        //批量下载存入document表，调文件服务

        var map =common.hashMap();
        map.put("code",code);
        map.put("data",out.toByteArray());
        $.queryService.insert("document_storage",map);
        logmsg("=========map========" + map)
        var document1 =common.hashMap();
        document1.put("code",code);
        document1.put("external_code",external_code);
        document1.put("filename",filename);
        document1.put("mime",contentType);
        document1.put("size",out.toByteArray().length);
        $.queryService.insert("document",document1);
        logmsg("=========document1========" + document1);
        imgs = common.isNullOrEmpty(imgs)?code:(imgs+ '|' + code)
    }
    var pod_no_list = $.queryService.select("tm_lw_pod").eq("shipment_no",shipment_no).findAll();
    if (parcel_zone.indexOf("国际")>=0){
        //国际更新提单文件（基础订单）
        var ob_gids=$.queryService.select("tm_shipment").eq("shipment_no",shipment_no).findAll("order_base_no")
        if (ob_gids.length){
            logmsg("=======更新提单文件的运单号为"+ob_gids[0].order_base_no)
            $.queryService.createUpdate("tm_order_base").eq("order_base_no", ob_gids[0].order_base_no)
                .set("image_group", imgs).update()
        }
    }else{
        //国内的更新回单文件
        if (pod_no_list.length){
            pod_no_list.forEach(function (pod_no) {
                //插入运输事件
                var nextvalSql = "select I_TRANSACTION_SEQUENCE.nextval nextval from dual"
                var nextvalList = $.getQueryService().getJdbcTemplate().queryForList(nextvalSql)
                var transaction_no = nextvalList.get(0).get("nextval")
                var ie_data = common.hashMap()
                ie_data.put("i_transaction_no", transaction_no) //事件号
                ie_data.put("domain_name", 'DEFAULT')
                ie_data.put("shipment_no",shipment_no)  //运单号
                ie_data.put("shipment_id",$.queryService.select("tm_shipment").eq("shipment_no",shipment_no).find().id)  //运单号
                ie_data.put("pod_no",pod_no.id) //货单编号
                ie_data.put("image_address",imgs) //图片
                ie_data.put("status_code_gid", "TRINA.POD_APP") //派车事件(接口)
                ie_data.put("event_date", $.now()) //事件时间
                ie_data.put("insert_date", $.now())
                ie_data.put("event_received_date", $.now()) //事件上传时间
                $.queryService.insert("tm_ie_shipmentstatus",ie_data)
                var existingIeRows = $.queryService.select("tm_ie_shipmentstatus")
                    .eq('pod_no',pod_no.id)
                    .and('ie_shipmentstatus.status_code_gid=? OR ie_shipmentstatus.status_code_gid=?', ['status_code_gid','status_code_gid'],['TRINA.POD_APP','TRINA.POD_MANUAL'])
                    .findAll()
                logger.debug("*************** existingIeRows *******************"+existingIeRows)
                var image_group = ""
                var pod_count = 0
                var pod_status= "false"


                existingIeRows.forEach(function(existingIeRow){
                    //图片链接合并，POD数量合计，状态更新
                    if (!_isNullOrEmpty(existingIeRow.get("image_address"))) {
                        image_group += existingIeRow.get("image_address") + "|"
                        pod_count ++
                        pod_status = "1"
                        logger.debug("*************** existingIeRows plus one *******************")

                    }
                })
                if(image_group) image_group = image_group.substring(0,image_group.length-1)

                //更新到 lw_pod  图片 、POD数量合计、状态

                var lw_pod= $.queryService.select("tm_lw_pod")
                    .eq("pod_no",pod_no.pod_no)
                    .find()

                lw_pod.put("pod_count",pod_count)
                lw_pod.put("pod_status",pod_status)
                lw_pod.put("image_group",image_group)
                if (!$.queryService.update("tm_lw_pod",lw_pod,"pod_count","pod_status","image_group")) {
                    throw ($.getProject().getMessageSourceAccessor().getMessage("response.data_modified_error"));
                }
            })

        }
    }
}

/*
* 1.接口名称:提单上传
* 2.触发条件:承运商调用
* */
httpHandlers.loading_file_upload = function($, httpRequest, httpResponse) {
    logmsg("==========loading_file_upload====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson结果为==========" + bodyJson)
    var json_item=JSON.parse(bodyJson)

    var token=httpRequest.getHeader("token")
    var agent_name=httpRequest.getHeader("agent_name")
    logmsg("=========token的值为==========" + token)
    logmsg("=========agent_name的值为==========" + agent_name)

    common.carrier_interface_check_token($,agent_name,token,"loading_file_upload")

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    var interface_log_map=common.hashMap()
    try {
        //校验参数
        var list=common.check_loading_file_upload_param($,json_item)
        //提单上传
        var image_code=common.get_code_by_url($,json_item.url)
        $.queryService.createUpdate("tm_order_base").eq("order_base_no", list[0].order_base_no)
            .set("image_group", image_code)
            .set("on_board_time", common.parseDateTime(json_item.on_board_time, 'yyyy-MM-dd HH:mm:ss'))
            .set("file_upload_time", common.now())
            .set("file_upload_user", "DEFAULT.EDI")
            .set("loading_upload_status", "1")
            .update()
        list=$.queryService.select("tm_order_base").eq("order_base_no", list[0].order_base_no).findAll()
        logmsg("=====list的值为"+common.toJson(list))
        if ((!(common.isNullOrEmpty(list[0].bl_no)||common.isNullOrEmpty(list[0].booking_no))) && list[0].order_type.indexOf("国际")>=0){
            var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
            try {
                //调用提单信息回传接口
                adapterProtocolService.outputs(null, "blInformationReturn", list);
            } catch (e) {
                logmsg("====调用提单信息回传接口报错"+e)
            }
        }
        interface_log_map.put("interface_status","10");	//接口状态-正常
        responseData.setCode(200);
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    }catch (e) {
        //构造返回数据
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode(500);
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    //插入日志表2
    interface_log_map.put("interface_code","booking_commission_feedback");	//接口代码
    interface_log_map.put("interface_name","承运商提单上传接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","承运商");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
    logmsg("==========loading_file_upload====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.loading_file_upload.user = 'DEFAULT.EDI'


/*
* 1.接口名称:运输任务同步(承运商)
* 2.触发条件: 批量调度触发
* */
common.transport_task_synchronization = function($,datas){
    var json_list = common.arrayList();
    datas.forEach(function(data){
        var lines=$.queryService.select("tm_shipment_line").eq("shipment_no",data.shipment_no).findAll()
        if (lines.length>0){
            lines=create_shipment_line_list($,data.shipment_no)
        }else{
            lines=null
        }
        var c_map = common.hashMap(
            "sync_identifier",data.push_carrier_flag==2?"D":(data.push_carrier_flag=='1'?"U":"I"),  //同步标识
            "order_base_id",data.order_base_no, //基础订单编号
            "shipment_id",data.shipment_no, //运单号
            "transport_mode",data.transport_mode, //运输方式
            "bl_no",data.bl_no, //提单号
            "booking_no",data.booking_no, //订舱号
            "eta",data.m_eta==null?null:common.formatDateTime(data.m_eta, 'yyyy-MM-dd HH:mm:ss'), //海运eta
            "etd",data.m_etd==null?null:common.formatDateTime(data.m_etd, 'yyyy-MM-dd HH:mm:ss'), //海运etd
            "early_pickup_date",data.local_etd==null?null:common.formatDateTime(data.local_etd, 'yyyy-MM-dd HH:mm:ss'), //预计装箱时间
            "remark",data.order_remark, //备注
            "servprov_gid",data.carrier, //承运商
            "attribute1",data.shipment_type, //运输段类型
            "attribute2",data.equipment, //箱型
            "lines",lines
        )
        json_list.add(c_map)
    })
    //根据承运商分组
    logmsg("=============得到的jsonlist"+common.toJson(json_list))
    var map = json_list.stream().collect(Collectors.groupingBy(function (order_release) {
        return order_release.servprov_gid==null?"":order_release.servprov_gid
    }));
    map.forEach(function (carrier, list) {
        if (!common.isNullOrEmpty(carrier)){
            var sys_cfg = $.queryService.select("md_system_query").eq("name", carrier).find(); // 查询数据
            var shipment_no_list=common.arrayList()
            list.forEach(function (item){
                shipment_no_list.add(item.shipment_no)
            })
            if(!common.isNullOrEmpty(sys_cfg)){
                //找到对应的承运商配置以及接口配置
                var sys_line_cfg = $.queryService.select("md_interface_management").eq("system_id", sys_cfg.id).eq("code", "transport_task_synchronization").eq("is_active","1").find();
                if(!common.isNullOrEmpty(sys_line_cfg)){
                    logmsg("==运输任务同步调用承运商入参为:"+common.toJson(json_list))
                    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                    var result=adapterProtocolService.outputs(null, sys_line_cfg.adapter_protocol_code, json_list);
                    result=JSON.parse(result)
                    var interface_log_map=common.hashMap();
                    if (result.code=='200'){
                        interface_log_map.put("interface_status","10");	//接口状态-正常
                        $.queryService.createUpdate("tm_shipment").in("shipment_no",shipment_no_list)
                            .set("push_carrier", "1").update()
                    }else{
                        interface_log_map.put("error_message",result.msg);	//异常信息
                        interface_log_map.put("interface_status","20");	//接口状态-异常
                    }
                    interface_log_map.put("interface_code","transport_task_synchronization_carrier");	//接口代码
                    interface_log_map.put("interface_name","运输任务同步承运商接口");	//接口描述
                    interface_log_map.put("interface_type","HTTP");	//接口类型
                    interface_log_map.put("external_system",carrier+"系统");	//外部系统
                    interface_log_map.put("interface_way","发起");	//接口方式
                    interface_log_map.put("request_data",common.toJson(json_list));	//请求报文
                    interface_log_map.put("response_data",common.toJson(result));	//响应报文
                    interface_log_map.put("insert_user","DEFAULT.EDI");	//接口插入用户
                    $.queryService.insert("tm_interface_log",interface_log_map);
                }
            }
        }

    })

}

function create_shipment_line_list($,shipment_no) {
    var return_list=common.arrayList()
    var shipmentLines = $.queryService.select("tm_shipment_line_query").eq("shipment_no", shipment_no).findAll();
    var pod_no=""
    var pod_list=$.queryService.select("tm_lw_pod").eq("shipment_no",shipment_no).findAll("pod_no")
    logmsg("=====明细中查到的pod为"+common.toJson(pod_list))
    if (pod_list.length){
        for (var i = 0; i < pod_list.length; i++) {
            pod_no+=pod_list[i].pod_no+"/"
        }
        logmsg("====拼接的pod为"+pod_no)
        pod_no=pod_no.substring(0, pod_no.length-1)
    }
    logmsg("====最后的pod为"+pod_no)
    shipmentLines.forEach(function (line) {
        var line_map=common.hashMap()
        line_map.put("line_id",line.shipment_line_no)
        line_map.put("pod_no",pod_no)
        line_map.put("customer",line.customer)
        line_map.put("gpi_no",line.gpi)
        line_map.put("customer_pi_no",line.customer_pi)
        line_map.put("source_location_gid",line.sour__name)
        line_map.put("original_location",line.sour__name)
        line_map.put("source_province",line.sour__province)
        line_map.put("source_city",line.sour__city)
        line_map.put("source_destination",line.sour__description)
        line_map.put("source_contacts",line.source_contact_name)
        line_map.put("source_tel",line.source_contact_tel)
        line_map.put("dest_location_gid",line.dest__name)
        line_map.put("dest_location_name",line.dest__name)
        line_map.put("receiving_province",line.dest__province)
        line_map.put("receiving_city",line.dest__city)
        line_map.put("destination",line.dest__description)
        line_map.put("dest_contacts",line.dest_contact)
        line_map.put("dest_tel",line.dest_phone)
        line_map.put("type",line.product_code)
        line_map.put("type_specifications",line.product_type)
        line_map.put("lot_no",line.lot_no)
        line_map.put("weight",line.weight)
        line_map.put("volume",line.volume)
        line_map.put("qty",line.qty)
        line_map.put("pallets",line.pallets)
        line_map.put("remark","")
        return_list.add(line_map)
    })
    return return_list
}
/*承运商获取业务接口需要token*/
common.tmGetCarrierToken=function ($,carrier,url_type){
    var accessToken=""
    //获取token的方式
    var url_info=$.queryService.select("md_serv_url_config").eq("carrier",carrier).eq("url_type",url_type).find()
    var row = $.queryService.select("adapter_token").eq("title", carrier+"获取Token").find();//查询token数据
    //如果等于空，则直接调用接口，进行新增。
    if (row ==null){
        var map=common.hashMap()
        map.put("grant_type",url_info.grant_type)
        map.put("username",url_info.username)
        map.put("password",url_info.password)
        var timestamp=new Date(common.now()).getTime()
        map.put("timestamp",timestamp)
        var signature=url_info.secretkey+url_info.accesskey+timestamp
        signature=Hashing.md5().hashString(signature, Charsets.UTF_8).toString();
        map.put("signature",signature)
        logmsg("=====构造的map为"+common.toJson(map))
        var result = common.httpRequest
            .post(url_info.token_url)
            .bodyText(common.toJson(map), 'application/json', 'UTF-8')
            .header("Content-Type", "application/json")
            .timeout(30000) // 调用别人的接口，都需要设置超时任务
            .send()
        result.contentType("application/json")
        result.charset("utf-8")
        result=JSON.parse(result.bodyText())
        if (result.code=='0'){
            accessToken=result.data.accessToken
            var tokenMap=common.hashMap()
            tokenMap.title = carrier+"获取Token"
            tokenMap.token = token;
            $.queryService.insert("adapter_token", tokenMap); // 插入数据
        }
    }else{
        //如果不等于空,则判断时间是否超两小时,超两小时需要重新获取token
        var time=row.update_date==null?row.insert_date:row.update_date;//最新时间
        var newTime = new Date(time).getTime();
        var timestamp = new Date().getTime();//当前时间戳
        var diffTime = timestamp - newTime
        logger.info("result====="+timestamp+"==2=="+newTime+"diffTime====="+diffTime);
        if(diffTime>7200*1000){//超过两小时调用接口
            var map=common.hashMap()
            map.put("grant_type",url_info.grant_type)
            map.put("username",url_info.username)
            map.put("password",url_info.password)
            var timestamp=new Date(common.now()).getTime()
            map.put("timestamp",timestamp)
            var signature=url_info.secretkey+url_info.accesskey+timestamp
            signature=Hashing.md5().hashString(signature, Charsets.UTF_8).toString();
            map.put("signature",signature)
            logmsg("=====构造的map为"+common.toJson(map))
            var result = common.httpRequest
                .post(url_info.token_url)
                .bodyText(common.toJson(map), 'application/json', 'UTF-8')
                .header("Content-Type", "application/json")
                .timeout(30000) // 调用别人的接口，都需要设置超时任务
                .send()
            result.contentType("application/json")
            result.charset("utf-8")
            result=JSON.parse(result.bodyText())
            if (result.code=='0'){
                accessToken=result.data.accessToken
                $.queryService.createUpdate("adapter_token").set("token",accessToken).eq("id", row.id).update();
            }
        }else{
            accessToken= row.token;
        }
    }
   return accessToken

};
//承运商提单上传接口参数校验
common.check_loading_file_upload_param=function ($,item){
    if (common.isNullOrEmpty(item.order_base_id)){
        throw '基础订单号必填'
    }else if(common.isNullOrEmpty(item.on_board_time)){
        throw 'on_board日期必填'
    }else if(common.isNullOrEmpty(item.url)){
        throw '文件url必填'
    }
    try {
        common.parseDateTime(item.on_board_time, 'yyyy-MM-dd HH:mm:ss')
    } catch (e) {
        throw 'on_board日期格式有误'
    }
    var list=$.queryService.select("tm_order_base").eq("order_base_no",item.order_base_id).findAll("order_base_no","order_type")
    if(list.size()<=0){
        throw '不存在的订单号:'+item.order_base_id
    }else if(list[0].order_type!='国际组件' && list[0].order_type!='国际料件'){
        throw item.order_base_id+'的订单类型为'+list[0].order_type
    }else{
        return list
    }
}
/*承运商使用的节点公共方法*/
common.tm_sp_update_progress_for_carrier_interface=function($,rows,data_source){
    //记录节点明细
    var ship_event_list = common.arrayList();

    var sort_map=tm_get_event_sort_all($).get("sort_map")
    sort_map.put(null,-1)
    //对运单遍历
    logmsg("=======要更新的运单列表之前为"+common.toJson(rows))
    for (var i = 0; i < rows.length; i++) {
        // 构造更新数据
        var update_map = common.hashMap();
        //明细声明
        var lines=rows[i].traceDetails
        logmsg("=======该运单号节点明细为:"+common.toJson(lines))
        // 1、分别插入事件表(根据节点不同，节点信息不同)
        for (var j = 0; j <lines.length ; j++) {
            var event_update_map = common.hashMap();
            var aux=lines[j]
            logmsg("=======该节点aux为:"+common.toJson(aux))
            update_map.put("current_node",aux.ship_event_code);
            if (aux.ship_event_code == 'truck_vehicle_dispatching'){//派车
                update_map.put("truck_no",aux.truck_no);  //车牌号
                update_map.put("driver_name",aux.driver_name); //司机
                update_map.put("driver_tel",aux.driver_tel); //司机电话
                update_map.put("local_etd",aux.early_pickup_date); //预计提货时间
                event_update_map.put("truck_no",aux.truck_no);
                event_update_map.put("driver_name",aux.driver_name);
                event_update_map.put("driver_tel",aux.driver_tel);
                event_update_map.put("early_pickup_date",aux.early_pickup_date);
            }else if (aux.ship_event_code == 'truck_arrive'){//已到厂
                update_map.put("actual_arrival_factory_time",aux.actual_arrival_time);
                event_update_map.put("actual_arrival_time",aux.actual_arrival_time);
            }else if(aux.ship_event_code == 'truck_entry'){ //进港(到目的地)
                event_update_map.put("actual_dest_port_time",aux.local_ata);
                update_map.put("local_ata",aux.local_ata);
            }else if(aux.ship_event_code == 'truck_departure'){ //仓库已发货
                update_map.put("local_atd",aux.local_atd);
                event_update_map.put("actual_delivery_time",aux.local_atd);
            }else if(aux.ship_event_code == 'empty_equipment_dispatched'){ //已提空箱
                update_map.put("current_node",aux.ship_event_code);  //当前节点
                update_map.put("container_no",aux.container_no);  //箱号
                update_map.put("seal_no",aux.seal_no); //封号
                /*update_map.put("tare_weight",aux.tare_weight); //皮重*/
                update_map.put("empty_container_address",aux.empty_container_address); //提空箱地点
                update_map.put("empty_container_finish_time",aux.empty_container_finish_time); //提空箱时间

                event_update_map.put("container_no",aux.container_no);
                event_update_map.put("lead_seal_number",aux.seal_no);
                //event_update_map.put("tare_weight",aux.tare_weight);
                event_update_map.put("pickup_empty_box_time",aux.empty_container_finish_time);
                event_update_map.put("pickup_empty_box_place",aux.empty_container_address);

            }else if(aux.ship_event_code == 'out_gate'){ //已提重箱
                event_update_map.put("lifting_box_time",aux.destination_pickup_time);
                update_map.put("destination_pickup_time",aux.destination_pickup_time);
            }else if(aux.ship_event_code == 'truck_entry'){ //进港(到目的地)
                event_update_map.put("actual_dest_port_time",aux.destination_pickup_time);
                update_map.put("local_ata",aux.local_ata);
            }else if(aux.ship_event_code == 'empty_committed'){ //已还空箱节点
                event_update_map.put("back_empty_box_time",aux.back_empty_box_time);
                update_map.put("back_empty_box_time",aux.back_empty_box_time);
            }else if(aux.ship_event_code == 'loaded_on_vessel'){ //装船完成
                event_update_map.put("actual_shipment_time",aux.actual_shipment_time);
                update_map.put("actual_shipment_time",aux.actual_shipment_time);
            }else if(aux.ship_event_code == 'vessel_departure'){ //开船节点
                event_update_map.put("atd",aux.m_atd);
                update_map.put("m_atd",aux.m_atd);
            }else if(aux.ship_event_code == 'vessel_arrival'){ //到达目的港
                event_update_map.put("ata",aux.m_ata);
                update_map.put("m_ata",aux.m_ata);
            }else if(aux.ship_event_code == 'customs_clearance'){ //清关完成
                event_update_map.put("actual_clearance_time",aux.actual_clearance_time);
                update_map.put("actual_clearance_time",aux.actual_clearance_time);
            }
            event_update_map.put("order_base_id",rows[i].order_base_id);
            event_update_map.put("current_code",aux.ship_event_code);
            event_update_map.put("event_date",common.now());
            event_update_map.put("data_source",data_source);
            event_update_map.put("shipment_id",rows[i].id);
            event_update_map.put("shipment_no",rows[i].shipment_no);
            ship_event_list.add(event_update_map)
            //更新运单信息
            var shipment_no_list=common.arrayList()
            var shipment_id_list=common.arrayList()
            shipment_no_list.add(rows[i].shipment_no)
            shipment_id_list.add(rows[i].id)
            //获取所有节点的排序信息
            logmsg("=======更新前的运单节点顺序为"+sort_map.get(rows[i].current_node))
            logmsg("=======要更新的节点顺序为"+sort_map.get(aux.ship_event_code))
            var new_current_node=$.queryService.select("tm_shipment").eq("id",rows[i].id).findAll("current_node")
            if(sort_map.get(new_current_node[0].current_node) > sort_map.get(aux.ship_event_code)){
                //如果要更新的节点在运单当前节点之前,那么不更新该运单节点
                update_map.put("current_node",new_current_node[0].current_node);  //当前节点
            }
            //更新节点为已提空箱,记录更新日志
            if(aux.ship_event_code == 'empty_equipment_dispatched' ||aux.ship_event_code=='truck_vehicle_dispatching'){
                var insert_log_map=common.hashMap(
                    "shipment_id",rows[i].id,
                    "shipment_no",rows[i].shipment_no,
                    "truck_no",aux.truck_no,
                    "driver_name",aux.driver_name,
                    "driver_tel",aux.driver_tel,
                    "container_no",aux.container_no,
                    "seal_no",aux.seal_no,
                    "empty_container_finish_time",aux.empty_container_finish_time,
                    "empty_container_address",aux.empty_container_address
                )
                $.queryService.insert("md_dispatch_change_log",insert_log_map);
            }
            //批量更新运单
            var update = $.queryService.createUpdate("tm_shipment").in("shipment_no",shipment_no_list)
            for (var k in update_map) {
                update.set(k,update_map.get(k))
                if(k=='m_atd' || k=='m_ata'){
                    //更新对应的欧洲订单
                    common.update_in_or_param($,shipment_id_list,k,update_map[k])
                }
            }
            update.update();
            logmsg("=======更新了运单"+common.toJson(shipment_no_list))
            //判断是否需要更新对应的订单和插入订单的节点明细
            if(!common.isNullOrEmpty(rows[i].order_base_id)){
                var sp_list=$.queryService.select("tm_shipment").eq("order_base_id",rows[i].order_base_id).findAll("shipment_no","current_node","shipment_type")
                var list=common.arrayList();
                if (aux.ship_event_code == 'truck_entry'){//进港节点
                    sp_list.forEach(function (sp) {
                        shipment_no_list.forEach(function (shipment_no) {
                            if (sp.shipment_no!=shipment_no && sp.shipment_type!='4'){
                                list.add(common.hashMap(
                                    "current_node",sp.current_node
                                ))
                            }
                        })
                    })
                }else if(aux.ship_event_code == 'truck_vehicle_dispatching' || aux.ship_event_code == 'empty_equipment_dispatched' || aux.ship_event_code =='truck_arrive' ||
                    aux.ship_event_code == 'truck_departure'){ //公路节点
                    sp_list.forEach(function (sp) {
                        shipment_no_list.forEach(function (shipment_no) {
                            if (sp.shipment_no!=shipment_no && (sp.shipment_type=='1' || sp.shipment_type=='2')){
                                list.add(common.hashMap(
                                    "current_node",sp.current_node
                                ))
                            }
                        })
                    })
                }else if(aux.ship_event_code =='loaded_on_vessel' || aux.ship_event_code == 'vessel_departure' || aux.ship_event_code =='vessel_arrival' || aux.ship_event_code == 'empty_committed'
                    || aux.ship_event_code == 'out_gate' || aux.ship_event_code == 'customs_clearance'){ //海运节点
                    sp_list.forEach(function (sp) {
                        shipment_no_list.forEach(function (shipment_no) {
                            if (sp.shipment_no!=shipment_no && (sp.shipment_type=='3' || sp.shipment_type=='1')){
                                list.add(common.hashMap(
                                    "current_node",sp.current_node
                                ))
                            }
                        })
                    })
                }
                logmsg("=======更新基础订单前的list"+common.toJson(list))
                common.tm_check_whether_update_order_base($,list,rows[i].order_base_id,aux,sort_map,data_source)
            }

        }
    }
    //插入节点信息
    if (ship_event_list.length>0){
        $.queryService.batchInsert("tm_shipment_event", ship_event_list);
    }
}

//获取所有节点的顺序
function tm_get_event_sort_all($) {
    var result_map=common.hashMap()
    var sort_map=common.hashMap()
    var label_map=common.hashMap()
    var list=$.queryService.select("choice").eq("category","ship_event_code").findAll("value","seq","label")
    list.forEach(function (item) {
        sort_map.put(item.value,item.seq)
        label_map.put(item.value,item.label)
    })
    result_map.put("sort_map",sort_map)
    result_map.put("label_map",label_map)
    return result_map
}
/*
* 1.接口名称:修改船期接口
* 2.触发方式:接口调用触发
* */
httpHandlers.shipping_date_update_feedback = function ($, httpRequest, httpResponse) {
    logmsg("==========shipping_date_update_feedback====开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_list = common.fromJson(bodyJson)
    logmsg("=========json_list==========" + json_list)

    var token=httpRequest.getHeader("token")
    var agent_name=httpRequest.getHeader("agent_name")
    common.carrier_interface_check_token($,agent_name,token,"booking_commission_feedback")

    //创建返回数据对象
    var ResponseData = Java.type("logwire.web.service.ResponseData");
    var responseData = new ResponseData();
    //构造日志map
    var interface_log_map = common.hashMap();

    try {
        // 校验接收的数据的条数
        if (common.isNullOrEmpty(json_list)) {
            throw '未接收到数据'
        }
        //2、从body中获取字段
        var error=""
        json_list.forEach(function(item){
            item = JSON.parse(item)
            //校验入参数据
            try {
                //必填项、基本数据校验
                common.check_shipping_date_update_feedback_params($, item)
                logmsg("=======校验完成了========");
                //构造入参和aux
                var order_base_map = createOrderBaseMapForShippingUpdate($,item);
                var rows=order_base_map.get("rows")
                var aux=order_base_map.get("aux")
                //执行修改船期
                var update_map = common.hashMap();
                update_map.put("m_vsl_voy",aux.m_vsl_voy); //船名船次
                update_map.put("f_vsl_voy",aux.f_vsl_voy); //驳船船名船次
                update_map.put("bl_no",aux.bl_no); //提单号
                update_map.put("booking_no",aux.booking_no); //托书号/订舱号
                update_map.put("hbl",aux.hbl); //HBL
                update_map.put("ams_no",aux.ams_no); //AMS_NO
                update_map.put("entry_ship_no",aux.entry_ship_no); //进仓编号
                update_map.put("early_pickup_date",aux.early_pickup_date); //预计提货时间
                update_map.put("etd",aux.etd); //预计开船时间
                update_map.put("actual_sail_time",aux.actual_sail_time); //实际开船时间
                update_map.put("eta",aux.eta); //预计到港时间
                update_map.put("epo",aux.epo); //预计开港时间
                update_map.put("epc",aux.epc); //预计截港时间
                update_map.put("destination_port_free_date2",aux.destination_port_free_date2); //目的港免堆期
                update_map.put("f_etd",aux.f_etd); //驳船预计开船时间
                update_map.put("f_eta",aux.f_eta); //驳船预计到港时间
                update_map.put("f_atd",aux.f_atd); //驳船实际开船时间
                update_map.put("shipowner",aux.shipowner); //船公司

                //更新基础订单
                logmsg("=======更新基础数据了========");
                var ob_id_list = common.arrayList();
                for (var i = 0; i < rows.length; i++) {
                    ob_id_list.add(rows[i].id);
                }
                var update = $.queryService.createUpdate("tm_order_base").in("id",ob_id_list);
                var old_list=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
                for (var key in update_map) {
                    if (ob_id_list.size() > 1) {
                        if (!common.isNullOrEmpty(update_map[key])) {
                            update.set(key,update_map[key]);
                        }
                    }else {
                        update.set(key,update_map[key]);
                    }
                }
                update.update();
                var new_list=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
                var re_push_list=common.arrayList()
                var shipping_date_log_list=common.arrayList()
                old_list.forEach(function (ol) {
                    var shipping_date_log_map=common.hashMap()
                    shipping_date_log_map.put("m_vsl_voy",aux.m_vsl_voy)
                    shipping_date_log_map.put("f_vsl_voy",aux.f_vsl_voy);
                    shipping_date_log_map.put("bl_no",aux.bl_no);
                    shipping_date_log_map.put("booking_no",aux.booking_no);
                    shipping_date_log_map.put("hbl",aux.hbl); //HBL
                    shipping_date_log_map.put("ams_no",aux.ams_no); //AMS_NO
                    shipping_date_log_map.put("entry_ship_no",aux.entry_ship_no); //进仓编号
                    shipping_date_log_map.put("early_pickup_date",aux.early_pickup_date);
                    shipping_date_log_map.put("etd",aux.etd);
                    shipping_date_log_map.put("atd",aux.actual_sail_time);
                    shipping_date_log_map.put("eta",aux.eta);
                    shipping_date_log_map.put("epo",aux.epo);
                    shipping_date_log_map.put("epc",aux.epc);
                    shipping_date_log_map.put("destination_port_free_date2",aux.destination_port_free_date2);
                    shipping_date_log_map.put("f_etd",aux.f_etd);
                    shipping_date_log_map.put("f_eta",aux.f_eta);
                    shipping_date_log_map.put("f_atd",aux.f_atd);
                    shipping_date_log_map.put("order_base_id",ol.id);
                    shipping_date_log_map.put("data_source","carrier");
                    shipping_date_log_map.put("shipowner",aux.shipowner);
                    var email_change_message=''
                    new_list.forEach(function (nl) {
                        if (nl.whether_subscribed=='1' && ol.order_base_no==nl.order_base_no && ol.bl_no != nl.bl_no){
                            logmsg("===进来更新了"+nl.order_base_no)
                            $.queryService.createUpdate("tm_order_base").eq("order_base_no",nl.order_base_no).set("whether_subscribed","0").set("subscription_date",null).set("query_id",null).update()
                            re_push_list.add(nl.id)
                        }
                        logmsg("=====推送标识为"+nl.push_cms)
                        logmsg("=====老的订舱号为为"+ol.booking_no)
                        logmsg("=====新的订舱号为"+nl.booking_no)
                        logmsg("=====老的id为"+ol.id)
                        logmsg("=====新的id为"+nl.id)
                        //判断哪些字段修改,更新对应的是否更新字段的值以及拼接邮件中的更新信息
                        if (ol.order_base_no==nl.order_base_no){
                            //同一单,开始判断
                            var map=common.hashMap(
                                "m_vsl_voy","船名船次",
                                "f_vsl_voy","驳船船名船次",
                                "bl_no","提单号",
                                "booking_no","托书号/订舱号",
                                "hbl","HBL",
                                "ams_no","AMS",
                                "entry_ship_no","进仓编号",
                                "early_pickup_date","预计提货时间",
                                "etd","预计开船时间",
                                "actual_sail_time","实际开船时间",
                                "eta","预计到港时间",
                                "epo","预计开港时间",
                                "epc","预计截港时间",
                                "f_etd","驳船预计开船时间",
                                "f_eta","驳船预计到港时间",
                                "f_atd","驳船实际开船时间",
                                "shipowner","船公司"
                            )
                            email_change_message=common.schedule_compare_change($,ol,nl,map,shipping_date_log_map)
                            $.queryService.createUpdate("tm_order_base").eq("id",nl.id).set("change_message",email_change_message).update()

                            logmsg("===========更新记录为"+email_change_message)
                            logmsg("===========更新map为"+common.toJson(update_map))
                        }
                    })
                    shipping_date_log_map.put("change_message",email_change_message);
                    if(!common.isNullOrEmpty(email_change_message)){
                        shipping_date_log_list.add(shipping_date_log_map)
                    }
                })
                //调用发布订阅公共方法
                if (re_push_list.length){
                    try {
                        var new_obs=$.queryService.select("tm_order_base_query").in("id",re_push_list).findAll()
                        common.tmElaneOceanSubscribeCommon($,new_obs)
                    } catch (e) {
                        logmsg("============批量更新修改重新发起订阅报错"+e)
                    }
                }
                /*更新运输订单*/
                var order_release_list=$.queryService.select("tm_order_release").in("order_base_id",ob_id_list).findAll("order_base_id")
                if (order_release_list.length>0){
                    //更新运输订单
                    order_release_list.forEach(function (order) {
                        var or_update_map = common.hashMap();
                        or_update_map.put("m_vsl_voy",aux.m_vsl_voy);
                        or_update_map.put("f_vsl_voy",aux.f_vsl_voy);
                        or_update_map.put("bl_no",aux.bl_no);
                        or_update_map.put("booking_no",aux.booking_no);
                        or_update_map.put("hbl",aux.hbl);
                        or_update_map.put("ams_no",aux.ams_no);
                        or_update_map.put("entry_ship_no",aux.entry_ship_no);
                        or_update_map.put("early_pickup_date",aux.early_pickup_date);
                        or_update_map.put("m_etd",aux.etd); //预计开船时间
                        or_update_map.put("m_eta",aux.eta); //预计到港时间
                        or_update_map.put("f_eta",aux.f_eta);
                        or_update_map.put("f_etd",aux.f_etd);
                        or_update_map.put("shipowner",aux.shipowner); //船公司
                        var update = $.queryService.createUpdate("tm_order_release").eq("order_base_id",order.order_base_id);
                        for (var key in or_update_map) {
                            if (rows.length==1){
                                update.set(key,or_update_map[key]);
                            }else{
                                if (!common.isNullOrEmpty(or_update_map[key])){
                                    update.set(key,or_update_map[key]);
                                }
                            }
                        }
                        update.update();
                    })
                }

                var shipment_list=$.queryService.select("tm_shipment").in("order_base_id",ob_id_list).findAll("id")
                if (shipment_list.length>0){
                    //更新运单
                    //var update_list=common.arrayList()
                    shipment_list.forEach(function (ship) {
                        var or_update_map = common.hashMap();
                        or_update_map.put("m_vsl_voy",aux.m_vsl_voy);
                        or_update_map.put("f_vsl_voy",aux.f_vsl_voy);
                        or_update_map.put("bl_no",aux.bl_no);
                        or_update_map.put("booking_no",aux.booking_no);
                        or_update_map.put("hbl",aux.hbl);
                        or_update_map.put("ams_no",aux.ams_no);
                        or_update_map.put("entry_ship_no",aux.entry_ship_no);
                        or_update_map.put("local_etd",aux.early_pickup_date);
                        or_update_map.put("m_etd",aux.etd); //预计开船时间
                        or_update_map.put("m_eta",aux.eta); //预计到港时间
                        or_update_map.put("f_eta",aux.f_eta);
                        or_update_map.put("f_etd",aux.f_etd);
                        or_update_map.put("shipowner",aux.shipowner); //船公司
                        var update = $.queryService.createUpdate("tm_shipment").eq("id",ship.id)
                        for (var key in or_update_map) {
                            if (rows.length==1){
                                update.set(key,or_update_map[key]);
                                if(key=='m_etd' || key=='m_eta'){
                                    var sp_list=common.arrayList()
                                    sp_list.add(ship.id)
                                    common.update_in_or_param($,sp_list,key,or_update_map[key])
                                }
                            }else{
                                if (!common.isNullOrEmpty(or_update_map[key])){
                                    update.set(key,or_update_map[key]);
                                    if(key=='m_etd' || key=='m_eta'){
                                        var sp_list=common.arrayList()
                                        sp_list.add(ship.id)
                                        common.update_in_or_param($,sp_list,key,or_update_map[key])
                                    }
                                }

                            }
                        }
                        update.update();
                    })
                }

                var settlement_list=$.queryService.select("tm_settlement").in("order_base_id",ob_id_list).findAll("id","settlement_stage","shipment_no")
                logmsg("====查到的结算单位"+common.toJson(settlement_list))
                if (settlement_list.length>0){
                    //更新结算单
                    settlement_list.forEach(function (ship) {
                        /*if(ship.settlement_stage!='TRINA.SER_AUDIT'){
                            throw ship.shipment_no+"结算单已审核,不能修改"
                        }*/
                        var or_update_map = common.hashMap();
                        or_update_map.put("m_vsl_voy",aux.m_vsl_voy);
                        or_update_map.put("f_vsl_voy",aux.f_vsl_voy);
                        or_update_map.put("bl_no",aux.bl_no);
                        or_update_map.put("booking_no",aux.booking_no);
                        or_update_map.put("hbl",aux.hbl);
                        or_update_map.put("ams_no",aux.ams_no);
                        or_update_map.put("entry_ship_no",aux.entry_ship_no);
                        or_update_map.put("local_etd",aux.early_pickup_date);
                        or_update_map.put("m_etd",aux.etd); //预计开船时间
                        or_update_map.put("m_eta",aux.eta); //预计到港时间
                        or_update_map.put("f_eta",aux.f_eta);
                        or_update_map.put("f_etd",aux.f_etd);
                        or_update_map.put("shipowner",aux.shipowner); //船公司
                        var update = $.queryService.createUpdate("tm_settlement").eq("id",ship.id)
                        for (var key in or_update_map) {
                            if (rows.length==1){
                                update.set(key,or_update_map[key]);
                            }else{
                                if (!common.isNullOrEmpty(or_update_map[key])){
                                    update.set(key,or_update_map[key]);
                                }
                            }
                        }
                        update.update();
                    })
                }
                //插入修改记录表
                logmsg("====修改记录表长度"+shipping_date_log_list.length)
                if(shipping_date_log_list.length){
                    $.queryService.batchInsert("tm_shipping_date_log",shipping_date_log_list);
                }


                // 触发更新eta超过三天预警
                common.tmOverseaEtaChangeEmailSend($,null,ob_id_list,null);

                //重新触发报关同步接口
                var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
                new_list=$.queryService.select("tm_order_base_query").in("id",ob_id_list).findAll()
                new_list.forEach(function (row) {
                    var list=common.arrayList()
                    //校验必填项
                    var necessary=common.tm_check_customs_declaration_info($,row)

                    var flag=true
                    if (!common.isNullOrEmpty(necessary)){
                        flag=false
                    }
                    //校验是否有运单并且生成费用
                    var sql="select id from tri_tm_shipment where order_base_no='"+row.order_base_no+"'";
                    var shipment_list=$.getQueryService().getJdbcTemplate().queryForList(sql)
                    if(shipment_list.length<=0){
                        flag=false
                    }
                    list.add(row)
                    try {
                        if (flag){
                            //调用报关信息同步接口
                            var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",row.id).findAll()
                            var result=adapterProtocolService.outputs(null, "blInformationSync", ob_lines);
                        }
                    } catch (e) {
                        logmsg("====修改船期报关接口报错为"+e)
                    }
                })
            } catch (e) {
                error+=e
            }
        })
        if (!common.isNullOrEmpty(error)){
            throw error
        }
        //构造返回数据
        interface_log_map.put("interface_status","10");	//接口状态-正常
        responseData.setCode("200");
        responseData.setMessageType("success");
        responseData.setMessage("调用成功");
    } catch (e) {
        //构造返回数据
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
        responseData.setCode("500");
        responseData.setMessageType("fail");
        responseData.setMessage(e);
    }

    //插入日志表2
    interface_log_map.put("interface_code","booking_commission_feedback");	//接口代码
    interface_log_map.put("interface_name","订舱结果反馈接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","SCP");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
    logmsg("==========deliveryPlanSync====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(common.toJson(responseData));
}
httpHandlers.shipping_date_update_feedback.user = 'DEFAULT.EDI'
//订舱结果接口数据校验
common.check_shipping_date_update_feedback_params= function($,item){
    if(common.isNullOrEmpty(item.order_base_id)){
        throw '基础订单编号为空'
    }else if(common.isNullOrEmpty(item.booking_no)){
        throw '订舱号为空'
    }else if(common.isNullOrEmpty(item.bl_no)){
        throw '提单号为空'
    }else if(common.isNullOrEmpty(item.m_vsl_voy)){
        throw '船名船次为空'
    }else if(common.isNullOrEmpty(item.destination_port_free_date2)){
        throw '目的港免堆期为空'
    }else if(common.isNullOrEmpty(item.etd)){
        throw '预计开船日期为空'
    }else if(common.isNullOrEmpty(item.eta)){
        throw '预计到港日期为空'
    }else if(common.isNullOrEmpty(item.early_pickup_date)){
        throw '预计装箱日期为空'
    }
    if(!common.isNullOrEmpty(item.m_vsl_voy) && item.m_vsl_voy.indexOf("/")<=0){
        //船名船次不包含/
        throw '填写的船名船次'+item.m_vsl_voy+"不符合规则,必须包含/"
    }
}
//构造订舱确认map
function createOrderBaseMapForShippingUpdate($,item) {
    var return_map=common.hashMap()
    var order_base_list=$.queryService.select("tm_order_base").eq("order_base_no",item.order_base_id).findAll()
    if (order_base_list.length<=0){
        throw '基础订单号为'+item.order_base_id+'的订单在系统中不存在,请检查'
    }

    //23-03-15 gaoyang 增加校验-订舱提单号不能重复
    if (!common.isNullOrEmpty(item.booking_no)) {
        var check_booking_no_sql = "select count(1) as countt from tri_tm_order_base where booking_no = '"+ item.booking_no +"' and order_base_no <> '"+ order_base_list[0].order_base_no +"'";
        logmsg("=======check_booking_no_sql========" + check_booking_no_sql);
        var check_booking_no_list = $.queryService.jdbcTemplate.queryForList(check_booking_no_sql)
        if (check_booking_no_list[0].countt > 0) {
            throw '填写的订舱号['+ item.booking_no +']已存在于其他基础订单'
        }
    }
    if (!common.isNullOrEmpty(item.bl_no)) {
        var check_bl_no_sql = "select count(1) as countt from tri_tm_order_base where bl_no = '"+ item.bl_no +"' and order_base_no <> '"+ order_base_list[0].order_base_no +"'";
        logmsg("=======check_bl_no_sql========" + check_bl_no_sql);
        var check_bl_no_list = $.queryService.jdbcTemplate.queryForList(check_bl_no_sql)
        if (check_bl_no_list[0].countt > 0) {
            throw '填写的提单号['+ item.bl_no +']已存在于其他基础订单'
        }
    }

    var aux=common.hashMap()
    aux.put("shipowner",item.inspection_number_code)
    aux.put("m_vsl_voy",item.m_vsl_voy)
    aux.put("f_vsl_voy",item.f_vsl_voy)
    aux.put("bl_no",item.bl_no)
    aux.put("booking_no",item.booking_no)
    aux.put("etd",item.etd==null?null:common.parseDateTime(item.etd, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("destination_port_free_date2",item.destination_port_free_date2)
    aux.put("early_pickup_date",item.early_pickup_date==null?null:common.parseDateTime(item.early_pickup_date, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("eta",item.eta==null?null:common.parseDateTime(item.eta, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("epo",item.epo==null?null:common.parseDateTime(item.epo, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("epc",item.epc==null?null:common.parseDateTime(item.epc, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("actual_sail_time",item.actual_sail_time==null?null:common.parseDateTime(item.actual_sail_time, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("hbl",item.attribute1)
    aux.put("ams_no",item.attribute2)
    aux.put("entry_ship_no",item.attribute3)
    aux.put("f_etd",item.f_etd==null?null:common.parseDateTime(item.f_etd, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("f_eta",item.f_eta==null?null:common.parseDateTime(item.f_eta, 'yyyy-MM-dd HH:mm:ss'))
    aux.put("f_atd",item.f_atd==null?null:common.parseDateTime(item.f_atd, 'yyyy-MM-dd HH:mm:ss'))
    return_map.put("rows",order_base_list)
    return_map.put("aux",aux)
    return return_map
}