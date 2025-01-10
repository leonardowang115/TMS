function logmsg(msg){
    common.getLogger("elane_api").info("========" + msg + "========");
}
/**
 * 亿海蓝输出型接口日志保存
 * @param {*} $
 * @param {*} bodyText 报文信息
 * @param {*} result 返回信息
 * @param {*} successState 成功状态
 * @param {*} interfaceCode 接口代码
 * @param {*} interfaceName 接口名称
 * @param {*} productType 亿海蓝产品类型 亿海蓝跟踪系统和电子围栏系统属于不同产品（两套技术体系，两套接口逻辑），导致返回的信息不一致
 */
common.tmElaneOutputInterfaceLog = function($, bodyText, result, successState, interfaceCode, interfaceName, productType){
    var interfaceLogMap = common.hashMap();
    var statusField;
    var statusField2;
    var messageField;
    var messageField2;
    var jsonResult = JSON.parse(result);
    if(productType == "fence"){
        statusField = "status";
        statusField2 = "Status";
        messageField = "msg";
    }else{
        statusField = "state";
        statusField2 = "State";
        messageField = "message";
        messageField2 = "Message";
    }
    if(jsonResult[statusField] == successState || jsonResult[statusField2] == successState){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", common.isNullOrEmpty(jsonResult[messageField])?jsonResult[messageField2]:jsonResult[messageField]);
        interfaceLogMap.put("interface_status", "20");
    }

    interfaceLogMap.put("interface_code", interfaceCode);
    interfaceLogMap.put("interface_name", interfaceName);
    interfaceLogMap.put("request_data", bodyText);
    interfaceLogMap.put("response_data", result);
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "ELANE");	//外部系统
    interfaceLogMap.put("interface_way", "发起");	//接口方式

    $.queryService.insert("tm_interface_log", interfaceLogMap);
}


/**
 * 定时获取亿蓝海Token
 * 执行频率：0 0 8 * * ?
 */
tasks.tmCreateDailyElaneToken = function($, taskContext, args){
    common.tmGetElaneToken($);
    //common.tmgetElaneToken($, "ship");
    //common.tmgetElaneToken($, "road");
}
tasks.tmCreateDailyElaneToken.transaction = true;//加入事务控制
/**
 * 获取亿海蓝token接口
 * 优先从数据库获取当天的token，没有时接口调用获取token并保存
 * @param {*} type token类型
 */
common.tmGetElaneToken = function($){
    var elaneToken = $.queryService.select("adapter_token").eq("title", "亿海蓝token").find();//查询token数据
    if(common.isNullOrEmpty(elaneToken.token)){
        //为空调用接口重新获取
        var data = common.hashMap();
        data.put("client_id",  $.getStringPreference('elane.client_id', ''));
        data.put("client_secret",  $.getStringPreference('elane.client_secret', ''));
        data.put("grant_type", $.getStringPreference('elane.grant_type', ''));
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "elane_token", data);

        returnToken = JSON.parse(returnToken);
        if(returnToken.state == "1"){//调用成功
            elaneToken.put("token", returnToken.access_token);
            $.queryService.update("adapter_token", elaneToken,'token');
        }
    }
    logmsg("the elaneToken is " + elaneToken);
    return elaneToken;
}

/**
 * 亿海蓝输入型接口日志保存
 */
common.tmElaneInputInterfaceLog = function($, resposeText, response, interfaceCode, interfaceName,logname){
    var interfaceLogMap = common.hashMap();

    if(response.code == "200"){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", response.message);
        interfaceLogMap.put("interface_status", "20");
    }
    interfaceLogMap.put("interface_code", interfaceCode);
    interfaceLogMap.put("interface_name", interfaceName);
    interfaceLogMap.put("request_data", resposeText);
    interfaceLogMap.put("response_data", common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "ELANE");	//外部系统
    interfaceLogMap.put("interface_way", "接收");	//接口方式
    $.queryService.insert("tm_interface_log", interfaceLogMap);
}


/**
 * 亿海蓝陆运节点动态反馈
 */
actions.tmElaneRoadNodeFeedback = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var row = JSON.parse(jsonData);
    var eventList = common.arrayList();
    var shipmentMap = common.hashMap();
    var traceDetails = common.arrayList();

    // 表头信息封装
    logmsg("========传入的参数为"+common.toJson(row))
    var shipment = $.queryService.select("tm_shipment").eq("shipment_no", row.RequestId).find();
    if (common.isNullOrEmpty(shipment)){
        response.code = "400";
        response.message = "传入的运单号"+row.RequestId+"在系统中查不到对应运单,请检查";
    }else{
        shipmentMap.put("id", shipment.id);
        shipmentMap.put("current_node", shipment.current_node);
        shipmentMap.put("driver_name", shipment.driver_name);
        shipmentMap.put("driver_tel", shipment.driver_tel);
        shipmentMap.put("truck_no", shipment.truck_no);
        shipmentMap.put("container_no", shipment.container_no);
        shipmentMap.put("seal_no", shipment.seal_no);
        shipmentMap.put("order_base_id", shipment.order_base_id);
        shipmentMap.put("shipment_type", shipment.shipment_type);

        // 亿海蓝节点数组中为按时间倒序
        // 而节点保存方法中逻辑会按照顺序保存
        // 此处需要将节点顺序反转
        common.tmArrayListReverse(row.TraceDetails);

        // 节点信息转换
        row.TraceDetails.forEach(function(node){
            var logwire_node=common.tmElaneRoadToLogwireNode($,node, shipment)
            //存在有效的节点才添加节点信息
            if (!common.isNullOrEmpty(logwire_node.ship_event_code)){
                traceDetails.add(logwire_node);
            }
        })

        shipmentMap.put("traceDetails", traceDetails);
        eventList.add(shipmentMap);
        try {
            // 调用批量更新节点方法
            logmsg("========调用更新公路节点方法之前的数据为"+common.toJson(eventList))
            if (traceDetails.length>0){
                //有节点需要更新时才更新
                common.tm_sp_update_progress_for_interface($, eventList, "follow_interface");
            }
        } catch (e) {
            response.code = "400";
            response.message = e;
        }
        if (response.code!='400'){
            response.code = "200";
            response.message = "接收成功";
        }
    }
    common.tmElaneInputInterfaceLog($, jsonData, response, "elaneRoadNodeFeedback", "亿海蓝_陆运_节点_反馈");
}
/**
 * 亿海蓝公路节点转成tms的节点
 */
common.tmElaneRoadToLogwireNode = function($,elaneOceanNode, shipment){
    var logwireNode = common.hashMap();
    logwireNode.put("container_status",elaneOceanNode.ContainerStatus);
    logwireNode.put("elane_event_code",elaneOceanNode.EventCode);
    logwireNode.put("elane_event_name",elaneOceanNode.EventName);
    logwireNode.put("elane_event_type",elaneOceanNode.EventType);
    logwireNode.put("location_code",elaneOceanNode.Location.LocationCode);
    logwireNode.put("location_name",elaneOceanNode.Location.LocationName);
    logwireNode.put("time_type",elaneOceanNode.TimeType);
    logwireNode.put("event_status",elaneOceanNode.EventStatus);
    if(elaneOceanNode.EventCode == "TA"){
        if (elaneOceanNode.EventStatus=='POL'){
            //到达始发地,表示已到厂节点
            if (shipment.current_node!="truck_arrive"){
                logwireNode.put("ship_event_code","truck_arrive")
                logwireNode.put("actual_arrival_factory_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
            }
        }else if(elaneOceanNode.EventStatus=='POD'){
            //到达目的地,表示进港(到目的地)
            if (shipment.current_node!="truck_entry"){
                logwireNode.put("ship_event_code","truck_entry")
                logwireNode.put("local_ata", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
            }
        }
    }else if(elaneOceanNode.EventCode == "TD"){
        if (elaneOceanNode.EventStatus=='POL'){
            //离开起始地
            var shipment_line=$.queryService.select("tm_shipment_line_query").eq("sour__name",elaneOceanNode.Location.LocationName).eq("shipment_id",shipment.id).findAll("id")
            if (shipment_line.length>0){
                //更新离开起始地标识
                shipment_line.forEach(function (sl) {
                    sl.pol_td="1"
                })
                $.queryService.batchUpdate("tm_shipment_line",shipment_line,"pol_td")
                var pol_td_list=$.queryService.select("tm_shipment_line_query").eq("shipment_id",shipment.id).findAll("pol_td")
                var count=0
                pol_td_list.forEach(function (pol) {
                    if (pol.pol_td=="1"){
                        count++
                    }
                })
                if (count==pol_td_list.length){
                    //全部都有始发地标识且运单节点不为仓库已发货
                    if (shipment.current_node!="truck_departure"){
                        //则添加运单节点
                        logwireNode.put("bl_event_code","truck_departure")
                        logwireNode.put("local_atd",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
                    }
                }
            }
        }else if(elaneOceanNode.EventStatus=='POD'){
            //离开目的地,不处理
        }
    }
    return logwireNode;
}


//运单进度更新提供给接口使用的公共方法
common.tm_sp_update_progress_for_interface=function($,rows,data_source){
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
            event_update_map.put("container_status",aux.container_status);
            event_update_map.put("elane_event_code",aux.elane_event_code);
            event_update_map.put("elane_event_name",aux.elane_event_name);
            event_update_map.put("elane_event_type",aux.elane_event_type);
            event_update_map.put("location_code",aux.location_code);
            event_update_map.put("location_name",aux.location_name);
            event_update_map.put("time_type",aux.time_type);
            event_update_map.put("event_status",aux.event_status);
            logmsg("=======该节点aux为:"+common.toJson(aux))
            update_map.put("current_node",aux.ship_event_code);
            if (aux.ship_event_code == 'truck_arrive'){//已到厂
                event_update_map.put("actual_arrival_time",aux.actual_arrival_factory_time);
                update_map.put("actual_arrival_factory_time",aux.actual_arrival_factory_time);
            }else if(aux.ship_event_code == 'truck_entry'){ //进港(到目的地)
                event_update_map.put("actual_dest_port_time",aux.local_ata);
                update_map.put("local_ata",aux.local_ata);
            }else if(aux.ship_event_code == 'truck_departure'){ //仓库已发货
                event_update_map.put("actual_delivery_time",aux.local_atd);
                update_map.put("local_atd",aux.local_atd);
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
            shipment_no_list.add(rows[i].shipment_no)
            //获取所有节点的排序信息
            logmsg("=======更新前的运单节点顺序为"+sort_map.get(rows[i].current_node))
            logmsg("=======要更新的节点顺序为"+sort_map.get(aux.ship_event_code))
            var new_current_node=$.queryService.select("tm_shipment").eq("id",rows[i].id).findAll("current_node")
            if(sort_map.get(new_current_node[0].current_node) > sort_map.get(aux.ship_event_code)){
                //如果要更新的节点在运单当前节点之前,那么不更新该运单节点
                update_map.put("current_node",new_current_node[0].current_node);  //当前节点
            }
            //更新节点为已提空箱,记录更新日志
            if(aux.ship_event_code == 'empty_equipment_dispatched'){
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
            var update = $.queryService.createUpdate("tm_shipment").in("id",shipment_no_list)
            for (var k in update_map) {
                update.set(k,update_map.get(k))
            }
            update.update();
            logmsg("=======更新了运单"+common.toJson(shipment_no_list))
            var sp_list=$.queryService.select("tm_shipment").eq("order_base_id",rows[i].order_base_id).findAll("shipment_no","current_node","shipment_type")
            //判断是否需要更新对应的订单和插入订单的节点明细
            if(!common.isNullOrEmpty(rows[i].order_base_id)){
                var list=common.arrayList();
                if (aux.ship_event_code == 'truck_entry'){//进港节点
                    sp_list.forEach(function (sp) {
                        shipment_no_list.forEach(function (shipment) {
                            if (sp.shipment_no!=shipment.shipment_no && sp.shipment_type!='4'){
                                list.add(common.hashMap(
                                    "current_node",sp.current_node
                                ))
                            }
                        })
                    })
                }else if(aux.ship_event_code == 'truck_vehicle_dispatching' || aux.ship_event_code == 'empty_equipment_dispatched' || aux.ship_event_code =='truck_arrive' ||
                    aux.ship_event_code == 'truck_departure'){ //公路节点
                    sp_list.forEach(function (sp) {
                        shipment_no_list.forEach(function (shipment) {
                            if (sp.shipment_no!=shipment.shipment_no && (sp.shipment_type=='1' || sp.shipment_type=='2')){
                                list.add(common.hashMap(
                                    "current_node",sp.current_node
                                ))
                            }
                        })
                    })
                }else if(aux.ship_event_code =='loaded_on_vessel' || aux.ship_event_code == 'vessel_departure' || aux.ship_event_code =='vessel_arrival' || aux.ship_event_code == 'empty_committed'
                    || aux.ship_event_code == 'out_gate' || aux.ship_event_code == 'customs_clearance'){ //海运节点
                    sp_list.forEach(function (sp) {
                        shipment_no_list.forEach(function (shipment) {
                            if (sp.shipment_no!=shipment.shipment_no && (sp.shipment_type=='3' || sp.shipment_type=='1')){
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