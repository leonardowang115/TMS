function logmsg(msg){
    common.getLogger("elane_api").info("========" + msg + "========");
}
var ArrayList = Java.type("java.util.ArrayList")
var HashMap = Java.type("java.util.HashMap")
var GPSDataSet = Java.type("logwire.web.service.location.entity.GPSDataSet")
var GPSDevice = Java.type("logwire.web.service.location.entity.GPSDevice")
var GPSData = Java.type("logwire.web.service.location.entity.GPSData")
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
    if(jsonResult[statusField] == successState || jsonResult[statusField2] == successState || jsonResult.status=='0'){//调用成功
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
    common.tmGetElaneToken($,'daily');
    //common.tmgetElaneToken($, "ship");
    //common.tmgetElaneToken($, "road");
}
tasks.tmCreateDailyElaneToken.transaction = true;//加入事务控制
/**
 * 获取亿海蓝token接口
 * 优先从数据库获取当天的token，没有时接口调用获取token并保存
 * @param {*} type token类型
 */
common.tmGetElaneToken = function($,type){
    var elaneToken = $.queryService.select("adapter_token").eq("title", "亿海蓝token").find();//查询token数据
    if(common.isNullOrEmpty(elaneToken.token) || "daily".equals(type)){
        //为空调用接口重新获取
        var data = common.hashMap();
        data.put("client_id",   common.get_preference($,'elane.client_id', ''));
        data.put("client_secret",   common.get_preference($,'elane.client_secret', ''));
        data.put("grant_type",  common.get_preference($,'elane.grant_type', ''));
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "elane_token", data);

        returnToken = JSON.parse(returnToken);
        if(!common.isNullOrEmpty(returnToken.access_token)){//调用成功
            elaneToken.put("token", returnToken.access_token);
            $.queryService.update("adapter_token", elaneToken,'token');
        }
    }
    logmsg("the elaneToken is " + elaneToken.token);
    return elaneToken.token;
}

/**
 * 亿海蓝输入型接口日志保存
 */
common.tmElaneInputInterfaceLog = function($, resposeText, response, interfaceCode, interfaceName){
    var interfaceLogMap = common.hashMap();

    if(response.code == "200" || common.isNullOrEmpty(response.state)){//调用成功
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
 * 亿海蓝陆运节点(公路节点)动态反馈
 */
actions.tmElaneRoadNodeFeedback = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var row = JSON.parse(jsonData);
    var eventList = common.arrayList();
    var traceDetails = common.arrayList();

    // 表头信息封装
    logmsg("========传入的参数为"+common.toJson(row))
    var shipment = $.queryService.select("tm_shipment").eq("shipment_no", row.RequestId).find();
    if (common.isNullOrEmpty(shipment)){
        response.code = "400";
        response.message = "传入的运单号"+row.RequestId+"在系统中查不到对应运单,请检查";
    }else{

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

        shipment.put("traceDetails", traceDetails);
        eventList.add(shipment);
        try {
            // 调用批量更新节点方法
            logmsg("========调用更新公路节点方法之前的数据为"+common.toJson(eventList))
            if (traceDetails.length>0){
                //有节点需要更新时才更新
                common.tm_sp_update_progress_for_interface($, eventList, "elane");
            }
        } catch (e) {
            logmsg("====更新公路节点报错为"+e)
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
            var shipment_line=$.queryService.select("tm_shipment_line_query").eq("sour__name",elaneOceanNode.Location.LocationName).eq("shipment_id",shipment.id).findAll()
            if (shipment_line.length>0){
                //更新离开起始地标识
                shipment_line.forEach(function (sl) {
                    sl.pol_td="1"
                })
                $.queryService.batchUpdate("tm_shipment_line",shipment_line,"pol_td")
                var pol_td_list=$.queryService.select("tm_shipment_line_query").eq("shipment_id",shipment.id).findAll()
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
                        logwireNode.put("ship_event_code","truck_departure")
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
            }else if(aux.ship_event_code == 'empty_equipment_dispatched'){ //已提空箱
                event_update_map.put("pickup_empty_box_time",aux.empty_container_finish_time);
                event_update_map.put("pickup_empty_box_place",aux.empty_container_address);
                update_map.put("empty_container_finish_time",aux.empty_container_finish_time);
                update_map.put("empty_container_address",aux.empty_container_address);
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


/**
 * 亿海蓝海运节点动态反馈
 */
actions.tmElaneOceanNodeFeedback = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;

    logmsg("=======异步之前的语句")
    //异步执行更新运单节点明细的方法
    var task = $.newTaskContext('tmElaneOceanNodeFeedback_task')
    var args=[]
    args[0]=jsonData
    $.task(task, args)
    logmsg("=======异步之后的语句")
    response.code = "200";
    response.message = "接收成功";
    //记录接口日志
    common.tmElaneInputInterfaceLog($, jsonData, response, "elaneOceanNodeFeedback", "亿海蓝_海运_节点_反馈")
}

//异步执行亿海蓝海运节点更新的方法
tasks.tmElaneOceanNodeFeedback_task = function ($, taskContext, args) {
    var json_object=JSON.parse(args[0])
    logmsg("=======亿海蓝海运接口入参为"+common.toJson(json_object))
    var eventList = common.arrayList();
    var begin_time = new Date();
    // 亿海蓝节点数组中为按时间倒序
    // 而节点保存方法中逻辑会按照顺序保存
    // 此处需要将节点顺序反转
    //common.tmArrayListReverse(json_object.EquipmentEvent.TraceDetails);
    // 根据基础订单号查询到海运运单
    var shipments= $.queryService.select("tm_shipment_query").eq("order_base_no", json_object.RequestId.replace('TRINA.','')).eq("shipment_type", "3").findAll()
    if (shipments.length<=0){
        //基础订单号不行时使用订阅id查询
        var ob_gid_list=$.queryService.select("tm_order_base").eq("query_id",json_object.QueryId).findAll("order_base_no")
        if(ob_gid_list.length){
            shipments= $.queryService.select("tm_shipment_query").eq("order_base_no", ob_gid_list[0].order_base_no).findAll()
        }
    }
    logmsg("=======查询到的运单为"+common.toJson(shipments))
    if(shipments.length){
        //组装运单及节点信息
        var fetch_ship_list= common.ocean_node_convert_to_tms_node($, shipments, json_object);
        fetch_ship_list.forEach(function (fetch) {
            eventList.add(fetch)
        })
    }
    var end_time = new Date();
    logmsg("====转化节点用时"+ (end_time.getTime() - begin_time.getTime()) / 1000)
    logmsg("=========调用节点方法之前的数据"+common.toJson(eventList))
    try {
        // 调用批量更新节点方法
        logmsg("=========调用批量更新节点方法"+common.toJson(eventList))
        common.tm_sp_update_progress_for_interface($, eventList, "elane");
    } catch (e) {
        logmsg("=========调用批量更新节点方法报错为"+e)
    }
}

/**
 * 亿海蓝海运运输节点转化节点信息
 * @param {*} findShipments 运单
 */
common.ocean_node_convert_to_tms_node = function($, findShipments, jsonobject){
    var retShipment = common.arrayList();
    //遍历运单
    findShipments.forEach(function(findShipment){
        //查询该运单明细的起始目的地亿海蓝编码
        var sp_line_list=$.queryService.select("tm_shipment_line_query").eq("shipment_no",findShipment.shipment_no).findAll()
        //运单的节点
        var traceDetails= common.arrayList()
        //不更新运单节点状态的节点明细(只做保存)
        var insert_event_list= common.arrayList()
        //遍历传过来的节点信息,转换成logwire节点
        /*亿海蓝节点转成系统识别的节点以及每个节点需要处理的逻辑
        * 1.OG-F-A:重箱出场对应已提重箱节点
        * 2.OG-E-A:空箱出场对应已提空箱节点
        * 3.1.TA-E-始发地:对应已到厂节点
        * 3.2.TA-F-目的地(IG-F一样):进港(到目的地)节点
        * 4.TD-F-始发地:拖车离开对应仓库已发货节点
        * 5.IG-E:空箱回场对应已还箱节点
        * 6.IG-F:重箱回场对应进港（到目的地）节点
        * 7.AE-POL-A:实际到达起始港表示装船完成节点
        * 8.AE-POL/POD/POC/POT-A/E:记录转船完成节点明细即可
        * 9.VD-POL-A:离港离开始发港表示开船节点
        * 10.VD-POL/POD/POC/POT-A/E:记录开船节点明细即可
        * 11.VA-POD-A:到目的港表示到达目的港节点
        * 12.VA-POL/POD/POC/POT-A/E:记录到达目的港明细即可
        * 13.CT:表示清关完成节点
        * 14.其他节点只记录节点明细*/
        var ob=$.queryService.select("tm_order_base").eq("order_base_no",findShipment.order_base_no).find()
        for (var i = 0; i < (jsonobject.EquipmentEvent).length; i++) {
            var item=(jsonobject.EquipmentEvent)[i];
            if(item.ContainerNo==findShipment.container_no){
                var details=item.TraceDetails
                logmsg("----遍历的节点为"+common.toJson(details))
                details.forEach(function(elaneOceanNode){
                    var logwireNode=common.hashMap()
                    logwireNode.put("elane_event_code",elaneOceanNode.EventCode);
                    logwireNode.put("elane_event_name",elaneOceanNode.EventName);
                    logwireNode.put("event_status",elaneOceanNode.LocationType);
                    logwireNode.put("location_code",elaneOceanNode.Location.UNLocationCode);
                    logwireNode.put("location_name",elaneOceanNode.Location.UNLocationName);
                    logwireNode.put("time_type",elaneOceanNode.TimeType);
                    logwireNode.put("container_status",elaneOceanNode.ContainerStatus);
                    if(elaneOceanNode.EventCode == "OG"){
                        if(elaneOceanNode.ContainerStatus == "E"){//空箱出场
                            if (elaneOceanNode.TimeType=="A"){
                                logwireNode.put("ship_event_code", "empty_equipment_dispatched");//运单的已提空箱节点
                            }
                            logwireNode.put("container_no", jsonobject.ContainerNo);
                            logwireNode.put("empty_container_address", elaneOceanNode.Location.DataProviderFacilityName);
                            logwireNode.put("empty_container_finish_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                        }else{
                            //重箱出场
                            if (elaneOceanNode.TimeType=="A"){
                                logwireNode.put("ship_event_code", "out_gate");  //已提重箱
                            }
                            logwireNode.put("destination_pickup_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                        }
                    }else if(elaneOceanNode.EventCode == "TA"){
                        if(elaneOceanNode.ContainerStatus == "F"){
                            //判断是否为到达目的地,到达目的地为进港(到目的地)节点
                            if (elaneOceanNode.LocationType=="POD"){
                                logwireNode.put("ship_event_code", "truck_entry");//进港(到目的地)节点
                                logwireNode.put("local_ata", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                            }
                        }
                    }else if(elaneOceanNode.EventCode == "IG"){
                        var ship_event_item=common.hashMap()
                        if(elaneOceanNode.ContainerStatus == "E"){ //空箱回场对应已还箱节点
                            if (elaneOceanNode.TimeType=="A"){
                                logwireNode.put("ship_event_code", "empty_committed");
                            }
                            logwireNode.put("back_empty_box_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                        }else{
                            if (elaneOceanNode.TimeType=="A"){
                                logwireNode.put("ship_event_code", "truck_entry");//重箱回场对应进港(到目的地)节点
                            }
                            logwireNode.put("local_ata", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                        }
                        if (elaneOceanNode.TimeType!="A"){
                            ship_event_item.put("shipment_id",findShipment.id)
                            ship_event_item.put("shipment_no",findShipment.shipment_no)
                            ship_event_item.put("event_time",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
                            ship_event_item.put("business_type",findShipment.shipment_type)
                            ship_event_item.put("time_type",elaneOceanNode.TimeType)
                            ship_event_item.put("event_status",elaneOceanNode.LocationType)
                            ship_event_item.put("data_source","elane")
                            ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
                            ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
                            ship_event_item.put("elane_event_name",elaneOceanNode.EventName);
                            ship_event_item.put("location_code",elaneOceanNode.Location.UNLocationCode);
                            ship_event_item.put("location_name",elaneOceanNode.Location.UNLocationName);
                            insert_event_list.add(ship_event_item)
                        }

                    }else if(elaneOceanNode.EventCode == "AE"){//装船
                        if (elaneOceanNode.LocationType=="POL" && elaneOceanNode.ContainerStatus=="F"){
                            //起始港实际时间
                            logwireNode.put("ship_event_code", "loaded_on_vessel");//装船完成节点
                            logwireNode.put("actual_shipment_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                        }else{
                            var ship_event_item=common.hashMap()
                            ship_event_item.put("shipment_id",findShipment.id)
                            ship_event_item.put("shipment_no",findShipment.shipment_no)
                            ship_event_item.put("event_time",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
                            ship_event_item.put("business_type",findShipment.shipment_type)
                            ship_event_item.put("time_type",elaneOceanNode.TimeType)
                            ship_event_item.put("event_status",elaneOceanNode.LocationType)
                            ship_event_item.put("data_source","elane")
                            ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
                            ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
                            ship_event_item.put("elane_event_name",elaneOceanNode.EventName);
                            ship_event_item.put("location_code",elaneOceanNode.Location.UNLocationCode);
                            ship_event_item.put("location_name",elaneOceanNode.Location.UNLocationName);
                            insert_event_list.add(ship_event_item)
                        }
                    }else if(elaneOceanNode.EventCode == "VD"){
                        if (elaneOceanNode.LocationType=="POL" && elaneOceanNode.TimeType=="A" && elaneOceanNode.ContainerStatus=="F"){
                            //离开起始港
                            logwireNode.put("ship_event_code", "vessel_departure");//即运单的开船节点
                            logwireNode.put("m_atd", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                        }else{
                            var ship_event_item=common.hashMap()
                            ship_event_item.put("shipment_id",findShipment.id)
                            ship_event_item.put("shipment_no",findShipment.shipment_no)
                            ship_event_item.put("event_time",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
                            ship_event_item.put("business_type",findShipment.shipment_type)
                            ship_event_item.put("time_type",elaneOceanNode.TimeType)
                            ship_event_item.put("event_status",elaneOceanNode.LocationType)
                            ship_event_item.put("data_source","elane")
                            ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
                            ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
                            ship_event_item.put("elane_event_name",elaneOceanNode.EventName);
                            ship_event_item.put("location_code",elaneOceanNode.Location.UNLocationCode);
                            ship_event_item.put("location_name",elaneOceanNode.Location.UNLocationName);
                            if (elaneOceanNode.TimeType=="E"){
                                var mul_list=$.queryService.select("tm_order_base").eq("id",findShipment.order_base_id).findAll("multimodal_transport")
                                if (mul_list.length && mul_list[0].multimodal_transport=='barge'){
                                    //多式联运为驳船
                                    if (elaneOceanNode.Location.UNLocationCode==findShipment.sour__elane_port_code){
                                        //港口国际代码和起运港一致,更新驳船etd
                                        ship_event_item.put("f_etd",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                        common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"f_etd","f_etd","f_etd",null,findShipment.id)
                                    }else if(elaneOceanNode.Location.UNLocationCode==findShipment.port__elane_port_code){
                                        //港口国际代码和中转港一致,更新母船etd
                                        ship_event_item.put("etd",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                        common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"m_etd","etd","m_etd",null,findShipment.id)
                                    }
                                }else{
                                    //不为驳船
                                    if (elaneOceanNode.Location.UNLocationCode==findShipment.sour__elane_port_code){
                                        //港口国际代码和起运港一致,更新etd
                                        ship_event_item.put("etd",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                        common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"m_etd","etd","m_etd",null,findShipment.id)
                                    }
                                }

                            }
                            insert_event_list.add(ship_event_item)
                        }
                    }else if(elaneOceanNode.EventCode == "VA"){
                        var ship_event_item=common.hashMap()
                        ship_event_item.put("shipment_id",findShipment.id)
                        ship_event_item.put("shipment_no",findShipment.shipment_no)
                        ship_event_item.put("event_time",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
                        ship_event_item.put("business_type",findShipment.shipment_type)
                        ship_event_item.put("time_type",elaneOceanNode.TimeType)
                        ship_event_item.put("event_status",elaneOceanNode.LocationType)
                        ship_event_item.put("data_source","elane")
                        ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
                        ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
                        ship_event_item.put("elane_event_name",elaneOceanNode.EventName);
                        ship_event_item.put("location_code",elaneOceanNode.Location.UNLocationCode);
                        ship_event_item.put("location_name",elaneOceanNode.Location.UNLocationName);
                        if (elaneOceanNode.LocationType=="POD" && elaneOceanNode.TimeType=="A"){
                            if(elaneOceanNode.ContainerStatus=="F"){
                                //实际到达目的港,这里表示可以更新运单
                                if(findShipment.execute_bu=='TBU'){
                                    if (elaneOceanNode.Location.UNLocationCode==findShipment.dest__elane_port_code && (findShipment.shipment_type=='3' || findShipment.shipment_type=='1')){
                                        logwireNode.put("ship_event_code", "vessel_arrival"); //到达目的港
                                        logwireNode.put("m_ata", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                    }
                                }else{
                                    logwireNode.put("ship_event_code", "vessel_arrival"); //到达目的港
                                    logwireNode.put("m_ata", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                }

                            }
                            if (elaneOceanNode.Location.UNLocationCode!=findShipment.dest__elane_port_code && (findShipment.shipment_type=='3' || findShipment.shipment_type=='1')){
                                ship_event_item.put("bl_ata",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"bl_ata","bl_ata",null,elaneOceanNode.Location.UNLocationCode,findShipment.id)
                                logmsg("=======目的港"+elaneOceanNode.Location.UNLocationCode)

                            }
                        }else{
                            if(elaneOceanNode.TimeType=="E"){
                                if (elaneOceanNode.Location.UNLocationCode==findShipment.port__elane_port_code && (findShipment.shipment_type=='3' || findShipment.shipment_type=='1')){
                                    //港口国际代码和中转港一致,更新驳船eta
                                    ship_event_item.put("f_eta",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                    common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"f_eta","f_eta","f_eta",null,findShipment.id)
                                }else if(elaneOceanNode.LocationType=="POD" && (findShipment.shipment_type=='3' || findShipment.shipment_type=='1')){
                                    //港口国际代码和目的港一致,更新母船eta
                                    ship_event_item.put("eta",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                    common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"m_eta","eta","m_eta",null,findShipment.id)
                                    common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"bl_eta","bl_eta",null,elaneOceanNode.Location.UNLocationCode,findShipment.id)
                                }
                                if(elaneOceanNode.Location.UNLocationCode!=findShipment.dest__elane_port_code && (findShipment.shipment_type=='3' || findShipment.shipment_type=='1')){
                                    if (elaneOceanNode.LocationType=="POD") {
                                        ship_event_item.put("bl_eta",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                                        common.tm_update_sp_and_ob($,findShipment.order_base_no,findShipment.shipment_no,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"bl_eta","bl_eta",null,elaneOceanNode.Location.UNLocationCode,findShipment.id)
                                    }
                                }
                            }
                        }
                        insert_event_list.add(ship_event_item)
                    }else if(elaneOceanNode.EventCode == "CT"){
                        //时间类型和节点代码判断为清关完成节点
                        logwireNode.put("ship_event_code", "customs_clearance"); //清关完成节点
                        logwireNode.put("actual_clearance_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
                    }else{
                        var ship_event_item=common.hashMap()
                        ship_event_item.put("shipment_id",findShipment.id)
                        ship_event_item.put("shipment_no",findShipment.shipment_no)
                        ship_event_item.put("event_time",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
                        ship_event_item.put("business_type",findShipment.shipment_type)
                        ship_event_item.put("time_type",elaneOceanNode.TimeType)
                        ship_event_item.put("event_status",elaneOceanNode.LocationType)
                        ship_event_item.put("data_source","elane")
                        ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
                        ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
                        ship_event_item.put("elane_event_name",elaneOceanNode.EventName);
                        ship_event_item.put("location_code",elaneOceanNode.Location.UNLocationCode);
                        ship_event_item.put("location_name",elaneOceanNode.Location.UNLocationName);
                        insert_event_list.add(ship_event_item)
                    }
                    if (!common.isNullOrEmpty(logwireNode.ship_event_code)){
                        traceDetails.add(logwireNode)
                    }
                    common.check_m_vol_update($,ob,elaneOceanNode)
                })
                logmsg("=======节点列表为"+common.toJson(traceDetails))
                findShipment.put("traceDetails", traceDetails);
                if (traceDetails.length){
                    //有需要更新运单的节点运单才返回
                    retShipment.add(findShipment);
                }
            }
        }
        logmsg("=======插入运单节点明细但不更新节点状态的数据"+common.toJson(insert_event_list))
        if (insert_event_list.length){
            $.queryService.batchInsert("tm_shipment_event",insert_event_list)
        }

    })
    return retShipment;
}

/**
 * 更新运单以及对应基础订单、运输订单的方法
 * @param {*} shipment_no 运单号
 * @param {*} EventTime 节点时间
 * @param {*} sp_para 要更新运单的参数
 * @param {*} ob_para 要更新基础订单的参数
 * @param {*} or_para 要更新运输订单的参数
 * @author lwl 2023-3-22
 */
common.tm_update_sp_and_ob = function($,order_base_no,shipment_no,EventTime,sp_para,ob_para,or_para,PODCode,shipment_id){
    //1.更新运单的sp_para字段值
    logmsg("=======sp_para===============" +sp_para)
    if(sp_para!=null){
        var shipment_id_list=common.arrayList()
        shipment_id_list.add(shipment_id)
        if (sp_para=="m_eta"){
            $.queryService.createUpdate("tm_shipment").eq("shipment_no",shipment_no)
                .set(sp_para,EventTime)
                .update()
        }else if(sp_para=="bl_eta"){
            $.queryService.createUpdate("tm_shipment").eq("shipment_no",shipment_no)
                .set(sp_para,EventTime)
                .set("bl_port_of_destination",PODCode).update()
        }else if(sp_para=="bl_ata"){
            $.queryService.createUpdate("tm_shipment").eq("shipment_no",shipment_no)
                .set(sp_para,EventTime)
                .set("bl_port_of_destination",PODCode).update()
            logmsg("=======mudigang===============" +PODCode)
        }else{
            $.queryService.createUpdate("tm_shipment").eq("shipment_no",shipment_no)
                .set(sp_para,EventTime).update()
        }
        common.update_in_or_param($,shipment_id_list,sp_para,EventTime,PODCode)
    }
    //2.是否有对应的基础订单,有的话也更新对应的字段
    if (!common.isNullOrEmpty(order_base_no)){
        if (ob_para=='etd'){
            var shipments=$.queryService.select("tm_shipment").eq("order_base_no",order_base_no).in("shipment_type","1,3").findAll("m_etd")
            var count=0
            shipments.forEach(function (shipment) {
                if (!common.isNullOrEmpty(shipment.m_etd)){
                    count++
                }
            })
            logmsg("===========count为"+count)
            logmsg("===========运单数量为"+shipments.length)
            if (count==shipments.length){
                //表示该基础订单下运单都有预计开船时间,这时候更新基础订单的预计开船时间
                //判断预计开船时间是否修改再看是不是要更新
                var obs=$.queryService.select("tm_order_base").eq("order_base_no",order_base_no).findAll()
                logmsg("=======更新前的预计开船时间为"+obs[0].etd)
                var change_message=''
                logmsg("=======要更新的预计开船时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
                if (common.isNullOrEmpty(obs[0].etd) || (common.formatDateTime(obs[0].etd, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())){
                    change_message="预计开船时间由"+(common.isNullOrEmpty(obs[0].etd)?"空":common.formatDateTime(obs[0].etd, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
                    $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no)
                        .set(ob_para,EventTime).update()
                    var shipping_date_log_map=common.hashMap()
                    shipping_date_log_map.put("order_base_id",obs[0].id)
                    shipping_date_log_map.put("data_source","elane")
                    shipping_date_log_map.put("bl_no",obs[0].bl_no)
                    shipping_date_log_map.put("booking_no",obs[0].booking_no)
                    shipping_date_log_map.put("hbl",obs[0].hbl)
                    shipping_date_log_map.put("ams_no",obs[0].ams_no)
                    shipping_date_log_map.put("entry_ship_no",obs[0].entry_ship_no)
                    shipping_date_log_map.put("is_etd_update","1")
                    shipping_date_log_map.put("atd",obs[0].actual_sail_time)
                    shipping_date_log_map.put("f_eta",obs[0].f_eta)
                    shipping_date_log_map.put("f_etd",obs[0].f_etd)
                    shipping_date_log_map.put("f_atd",obs[0].f_atd)
                    shipping_date_log_map.put("etd",EventTime)
                    shipping_date_log_map.put("eta",obs[0].eta)
                    shipping_date_log_map.put("epo",obs[0].epo)
                    shipping_date_log_map.put("epc",obs[0].epc)
                    shipping_date_log_map.put("early_pickup_date",obs[0].early_pickup_date)
                    shipping_date_log_map.put("f_vsl_voy",obs[0].f_vsl_voy)
                    shipping_date_log_map.put("m_vsl_voy",obs[0].m_vsl_voy)
                    shipping_date_log_map.put("change_message",change_message)
                    $.queryService.insert("tm_shipping_date_log",shipping_date_log_map)
                    //更新预计开船时间,需要重新推送cms报关同步接口
                    logmsg("要更新基础订单的预计开船时间了,基础订单号为"+order_base_no)
                    var ob_list= $.queryService.select("tm_order_base_query").eq("order_base_no",order_base_no).findAll()
                    common.bulidBlInformationSync($,ob_list)
                }
            }
        }else if(ob_para=='f_etd'){
            var shipments=$.queryService.select("tm_shipment").eq("order_base_no",order_base_no).in("shipment_type","1,3").findAll("f_etd")
            var count=0
            shipments.forEach(function (shipment) {
                if (!common.isNullOrEmpty(shipment.f_etd)){
                    count++
                }
            })
            if (count==shipments.length){
                //表示该基础订单下运单都有预计开船时间,这时候更新基础订单的预计开船时间
                //判断预计开船时间是否修改再看是不是要更新
                var obs=$.queryService.select("tm_order_base").eq("order_base_no",order_base_no).findAll()
                logmsg("=======更新前的驳船预计开船时间为"+obs[0].f_etd)
                var change_message=''
                logmsg("=======要更新的驳船预计开船时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
                if ((common.isNullOrEmpty(obs[0].f_etd) || (common.formatDateTime(obs[0].f_etd, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())) && obs[0].multimodal_transport=='barge'){
                    change_message="驳船预计开船时间由"+(common.isNullOrEmpty(obs[0].f_etd)?"空":common.formatDateTime(obs[0].f_etd, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
                    $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no)
                        .set(ob_para,EventTime).update()
                    var shipping_date_log_map=common.hashMap()
                    shipping_date_log_map.put("order_base_id",obs[0].id)
                    shipping_date_log_map.put("data_source","elane")
                    shipping_date_log_map.put("bl_no",obs[0].bl_no)
                    shipping_date_log_map.put("booking_no",obs[0].booking_no)
                    shipping_date_log_map.put("hbl",obs[0].hbl)
                    shipping_date_log_map.put("ams_no",obs[0].ams_no)
                    shipping_date_log_map.put("entry_ship_no",obs[0].entry_ship_no)
                    shipping_date_log_map.put("is_f_etd_update","1")
                    shipping_date_log_map.put("atd",obs[0].actual_sail_time)
                    shipping_date_log_map.put("etd",obs[0].etd)
                    shipping_date_log_map.put("f_etd",EventTime)
                    shipping_date_log_map.put("f_eta",obs[0].f_eta)
                    shipping_date_log_map.put("f_atd",obs[0].f_atd)
                    shipping_date_log_map.put("eta",obs[0].eta)
                    shipping_date_log_map.put("epo",obs[0].epo)
                    shipping_date_log_map.put("epc",obs[0].epc)
                    shipping_date_log_map.put("early_pickup_date",obs[0].early_pickup_date)
                    shipping_date_log_map.put("f_vsl_voy",obs[0].f_vsl_voy)
                    shipping_date_log_map.put("m_vsl_voy",obs[0].m_vsl_voy)
                    shipping_date_log_map.put("change_message",change_message)
                    $.queryService.insert("tm_shipping_date_log",shipping_date_log_map)
                    //更新驳船预计开船时间,需要重新推送cms报关同步接口
                    logmsg("要更新基础订单的驳船预计开船时间了,基础订单号为"+order_base_no)
                    var ob_list= $.queryService.select("tm_order_base_query").eq("order_base_no",order_base_no).findAll()
                    common.bulidBlInformationSync($,ob_list)
                }
            }
        }else if(ob_para=='eta'){
            var shipments=$.queryService.select("tm_shipment").eq("order_base_no",order_base_no).in("shipment_type","1,3").findAll("m_eta")
            var count=0
            shipments.forEach(function (shipment) {
                if (!common.isNullOrEmpty(shipment.m_eta)){
                    count++
                }
            })
            logmsg("===========count为"+count)
            logmsg("===========运单数量为"+shipments.length)
            if (count==shipments.length){
                //表示该基础订单下运单都有预计开船时间,这时候更新基础订单的预计开船时间
                //判断预计开船时间是否修改再看是不是要更新
                var obs=$.queryService.select("tm_order_base").eq("order_base_no",order_base_no).findAll()
                logmsg("=======要更新的预计到港时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
                var change_message=''
                if (common.isNullOrEmpty(obs[0].eta) || (common.formatDateTime(obs[0].eta, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())){
                    change_message="预计到港时间由"+(common.isNullOrEmpty(obs[0].eta)?"空":common.formatDateTime(obs[0].eta, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
                    $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no)
                        .set(ob_para,EventTime).update()
                    var shipping_date_log_map=common.hashMap()
                    shipping_date_log_map.put("order_base_id",obs[0].id)
                    shipping_date_log_map.put("data_source","elane")
                    shipping_date_log_map.put("bl_no",obs[0].bl_no)
                    shipping_date_log_map.put("booking_no",obs[0].booking_no)
                    shipping_date_log_map.put("hbl",obs[0].hbl)
                    shipping_date_log_map.put("ams_no",obs[0].ams_no)
                    shipping_date_log_map.put("entry_ship_no",obs[0].entry_ship_no)
                    shipping_date_log_map.put("is_eta_update","1")
                    shipping_date_log_map.put("atd",obs[0].actual_sail_time)
                    shipping_date_log_map.put("etd",obs[0].etd)
                    shipping_date_log_map.put("eta",EventTime)
                    shipping_date_log_map.put("epo",obs[0].epo)
                    shipping_date_log_map.put("epc",obs[0].epc)
                    shipping_date_log_map.put("f_eta",obs[0].f_eta)
                    shipping_date_log_map.put("f_etd",obs[0].f_etd)
                    shipping_date_log_map.put("f_atd",obs[0].f_atd)
                    shipping_date_log_map.put("early_pickup_date",obs[0].early_pickup_date)
                    shipping_date_log_map.put("f_vsl_voy",obs[0].f_vsl_voy)
                    shipping_date_log_map.put("m_vsl_voy",obs[0].m_vsl_voy)
                    shipping_date_log_map.put("change_message",change_message)
                    $.queryService.insert("tm_shipping_date_log",shipping_date_log_map)
                    //更新预计开船时间,需要重新推送cms报关同步接口
                    logmsg("==========更新记录为"+change_message)
                    logmsg("要更新基础订单的预计到港时间了,基础订单号为"+order_base_no)
                    var ob_list= $.queryService.select("tm_order_base_query").eq("order_base_no",order_base_no).findAll()
                    common.bulidBlInformationSync($,ob_list)
                }
            }
        }else if(ob_para=='f_eta'){
            var shipments=$.queryService.select("tm_shipment").eq("order_base_no",order_base_no).in("shipment_type","1,3").findAll("f_eta")
            var count=0
            shipments.forEach(function (shipment) {
                if (!common.isNullOrEmpty(shipment.f_eta)){
                    count++
                }
            })
            logmsg("===========count为"+count)
            logmsg("===========运单数量为"+shipments.length)
            if (count==shipments.length){
                //表示该基础订单下运单都有驳船预计到港时间,这时候更新基础订单的驳船预计到港时间
                //判断驳船预计到港时间是否修改再看是不是要更新
                var obs=$.queryService.select("tm_order_base").eq("order_base_no",order_base_no).findAll()
                logmsg("=======要更新的驳船预计到港时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
                var change_message=''
                if ((common.isNullOrEmpty(obs[0].f_eta) || (common.formatDateTime(obs[0].f_eta, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())) && obs[0].multimodal_transport=='barge'){
                    change_message="驳船预计到港时间由"+(common.isNullOrEmpty(obs[0].f_eta)?"空":common.formatDateTime(obs[0].f_eta, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
                    $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no)
                        .set(ob_para,EventTime).update()
                    var shipping_date_log_map=common.hashMap()
                    shipping_date_log_map.put("order_base_id",obs[0].id)
                    shipping_date_log_map.put("data_source","elane")
                    shipping_date_log_map.put("bl_no",obs[0].bl_no)
                    shipping_date_log_map.put("booking_no",obs[0].booking_no)
                    shipping_date_log_map.put("hbl",obs[0].hbl)
                    shipping_date_log_map.put("ams_no",obs[0].ams_no)
                    shipping_date_log_map.put("entry_ship_no",obs[0].entry_ship_no)
                    shipping_date_log_map.put("is_f_eta_update","1")
                    shipping_date_log_map.put("atd",obs[0].actual_sail_time)
                    shipping_date_log_map.put("etd",obs[0].etd)
                    shipping_date_log_map.put("eta",obs[0].eta)
                    shipping_date_log_map.put("f_eta",EventTime)
                    shipping_date_log_map.put("epo",obs[0].epo)
                    shipping_date_log_map.put("epc",obs[0].epc)
                    shipping_date_log_map.put("f_etd",obs[0].f_etd)
                    shipping_date_log_map.put("f_atd",obs[0].f_atd)
                    shipping_date_log_map.put("early_pickup_date",obs[0].early_pickup_date)
                    shipping_date_log_map.put("f_vsl_voy",obs[0].f_vsl_voy)
                    shipping_date_log_map.put("m_vsl_voy",obs[0].m_vsl_voy)
                    shipping_date_log_map.put("change_message",change_message)
                    $.queryService.insert("tm_shipping_date_log",shipping_date_log_map)
                    //更新预计开船时间,需要重新推送cms报关同步接口
                    logmsg("==========更新记录为"+change_message)
                    logmsg("要更新基础订单的驳船预计到港时间了,基础订单号为"+order_base_no)
                    var ob_list= $.queryService.select("tm_order_base_query").eq("order_base_no",order_base_no).findAll()
                    common.bulidBlInformationSync($,ob_list)
                }
            }
        }else if (ob_para=='bl_ata'){
            $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no)
                .set(ob_para,EventTime)
                .set("bl_port_of_destination",PODCode).update()

        }else if(ob_para=='bl_eta'){
            $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no)
                .set(ob_para,EventTime)
                .set("bl_port_of_destination",PODCode).update()
        } else {
            $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no)
                .set(ob_para,EventTime).update()
        }
        //如果存在运输订单,更新运输订单的预计开船时间
        //var order_release_list=$.queryService.select("order_release").eq("ob_gid",order_base_gid).findAll("ob_gid","order_release_gid")
        //3.是否有对应的运输订单有的话则更新运输订单的对应字段
        if (or_para!=null){
            $.queryService.createUpdate("tm_order_release").eq("order_base_no",order_base_no)
                .set(or_para,EventTime)
                .update()
        }
    }

}

/**
 * 亿海蓝海运预警接口
 */
actions.elaneOceanWarning = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var rows = JSON.parse(jsonData);
    rows.forEach(function (row){
        //遍历预警信息
        var map=common.hashMap()
        map.put("alert_id",common.isNullOrEmpty(row.AlertId)?null:row.AlertId)
        map.put("category",common.isNullOrEmpty(row.Category)?null:row.Category)
        map.put("alert_type",common.isNullOrEmpty(row.AlertType)?null:row.AlertType)
        map.put("alert_level",common.isNullOrEmpty(row.AlertLevel)?null:row.AlertLevel)
        map.put("alert_message",common.isNullOrEmpty(row.AlertMessage)?null:row.AlertMessage)
        //message_params的信息
        map.put("query_ids",common.isNullOrEmpty(row.QueryIds)?null:row.QueryIds)
        map.put("trace_nos",common.isNullOrEmpty(row.TraceNos)?null:row.TraceNos)
        map.put("scac",common.isNullOrEmpty(row.SCAC)?null:row.SCAC)
        map.put("vessel",common.isNullOrEmpty(row.Vessel)?null:row.Vessel)
        map.put("voyage",common.isNullOrEmpty(row.Voyage)?null:row.Voyage)
        map.put("port_code",common.isNullOrEmpty(row.PortCode)?null:row.PortCode)
        map.put("port_name",common.isNullOrEmpty(row.PortName)?null:row.PortName)
        map.put("time_zone",common.isNullOrEmpty(row.TimeZone)?null:row.TimeZone)
        map.put("container_no",common.isNullOrEmpty(row.ContainerNo)?null:row.ContainerNo)
        map.put("first_vessel",common.isNullOrEmpty(row.FirstVessel)?null:row.FirstVessel)
        map.put("first_voyage",common.isNullOrEmpty(row.FirstVoyage)?null:row.FirstVoyage)
        map.put("second_vessel",common.isNullOrEmpty(row.SecondVessel)?null:row.SecondVessel)
        map.put("second_voyage",common.isNullOrEmpty(row.SecondVoyage)?null:row.SecondVoyage)
        map.put("demurrage",common.isNullOrEmpty(row.Demurrage)?null:row.Demurrage)
        map.put("speed",common.isNullOrEmpty(row.Speed)?null:row.Speed)
        map.put("arrive_time_p",common.isNullOrEmpty(row.ArriveTime_P) ? null :common.parseDateTime(row.ArriveTime_P, "yyyy-MM-dd HH:mm"))
        map.put("arrive_time_e",common.isNullOrEmpty(row.ArriveTime_E) ? null :common.parseDateTime(row.ArriveTime_E, "yyyy-MM-dd HH:mm"))
        map.put("arrive_time_a",common.isNullOrEmpty(row.ArriveTime_A) ? null :common.parseDateTime(row.ArriveTime_A, "yyyy-MM-dd HH:mm"))
        map.put("departure_time_e",common.isNullOrEmpty(row.DepartureTime_E) ? null :common.parseDateTime(row.DepartureTime_E, "yyyy-MM-dd HH:mm"))
        map.put("departure_time_p",common.isNullOrEmpty(row.DepartureTime_P) ? null :common.parseDateTime(row.DepartureTime_P, "yyyy-MM-dd HH:mm"))
        map.put("departure_time_a",common.isNullOrEmpty(row.DepartureTime_A) ? null :common.parseDateTime(row.DepartureTime_A, "yyyy-MM-dd HH:mm"))
        map.put("first_vessel_arrive_time_e",common.isNullOrEmpty(row.FirstVesselArrivalTime_E) ? null :common.parseDateTime(row.FirstVesselArrivalTime_E, "yyyy-MM-dd HH:mm"))
        map.put("first_vessel_arrive_time_a",common.isNullOrEmpty(row.FirstVesselArrivalTime_A) ? null :common.parseDateTime(row.FirstVesselArrivalTime_A, "yyyy-MM-dd HH:mm"))
        map.put("second_vessel_arrive_time_e",common.isNullOrEmpty(row.SecondVesselArrivalTime_E) ? null :common.parseDateTime(row.SecondVesselArrivalTime_E, "yyyy-MM-dd HH:mm"))
        map.put("second_vessel_arrive_time_a",common.isNullOrEmpty(row.SecondVesselArrivalTime_A) ? null :common.parseDateTime(row.SecondVesselArrivalTime_A, "yyyy-MM-dd HH:mm"))
        map.put("discharge_time",common.isNullOrEmpty(row.DischargeTime) ? null :common.parseDateTime(row.DischargeTime, "yyyy-MM-dd HH:mm"))
        map.put("out_gate_time",common.isNullOrEmpty(row.OutGateTime) ? null :common.parseDateTime(row.OutGateTime, "yyyy-MM-dd HH:mm"))
        map.put("in_gate_time",common.isNullOrEmpty(row.InGateTime) ? null :common.parseDateTime(row.InGateTime, "yyyy-MM-dd HH:mm"))
        if(row.AlertType=='7'){
            map.put("event_type",common.isNullOrEmpty(row.EventType)?null:(row.EventType==0?"停止":(row.EventType==1?"低速航行":(row.EventType==2?"正常航行":"高速航行"))))
        }else if(row.AlertType=='8'){
            map.put("event_type",common.isNullOrEmpty(row.EventType)?null:(row.EventType==0?"海峡区":(row.EventType==1?"运河区":"海盗区")))
        }else if(row.AlertType=='10'){
            map.put("event_type",common.isNullOrEmpty(row.EventType)?null:(row.EventType==0?"航线预计轨迹与台风重合":(row.EventType==1?"船舶在台风区域":"未来停靠的港口有台风")))
        }
        map.put("event_description",common.isNullOrEmpty(row.EventDescription)?null:row.EventDescription)
        map.put("date_time",common.isNullOrEmpty(row.DateTime) ? null :common.parseDateTime(row.DateTime, "yyyy-MM-dd HH:mm"))
        map.put("lon",common.isNullOrEmpty(row.Lon)?null:row.Lon)
        map.put("lat",common.isNullOrEmpty(row.Lat)?null:row.Lat)
        map.put("location_name",common.isNullOrEmpty(row.LocationName)?null:row.LocationName)
        map.put("location_code",common.isNullOrEmpty(row.LocationCode)?null:row.LocationCode)
        map.put("date_type",common.isNullOrEmpty(row.DateType)?null:row.DateType)
        map.put("area_id",common.isNullOrEmpty(row.AreaId)?null:row.AreaId)
        map.put("area_name",common.isNullOrEmpty(row.AreaName)?null:row.AreaName)
        map.put("congestion_index",common.isNullOrEmpty(row.CongestionIndex)?null:row.CongestionIndex)
        map.put("estimated_waiting_time",common.isNullOrEmpty(row.EstimatedWaitingTime) ? null :common.parseDateTime(row.EstimatedWaitingTime, "yyyy-MM-dd HH:mm"))
        map.put("stay_anchor_num",common.isNullOrEmpty(row.StayAnchorNum)?null:row.StayAnchorNum)
        map.put("stay_berth_num",common.isNullOrEmpty(row.StayBerthNum)?null:row.StayBerthNum)
        map.put("stay_anchor_duration",common.isNullOrEmpty(row.StayAnchorDuration)?null:row.StayAnchorDuration)
        map.put("StayBerthDuration",common.isNullOrEmpty(row.StayBerthDuration)?null:row.StayBerthDuration)
        map.put("lat_eta",common.isNullOrEmpty(row.LastETA) ? null :common.parseDateTime(row.LastETA, "yyyy-MM-dd HH:mm"))
        map.put("eta",common.isNullOrEmpty(row.ETA) ? null :common.parseDateTime(row.ETA, "yyyy-MM-dd HH:mm"))

    })
    response.code = "200";
    response.message = "";
    common.tmElaneInputInterfaceLog($, jsonData, response, "elaneOceanWarning", "亿海蓝_海运_预警");
}


/**
 * 亿海蓝【公路+海运】海船行驶轨迹数据接口
 */
actions.elaneShipTravelData = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var json_data = JSON.parse(jsonData);


    logmsg("亿海蓝【海运】海船行驶轨迹数据接口=====存储gps")
    logmsg("==========json_list============" + json_data);
    common.tmSetGpsFromElane($, json_data);

    response.code = "200";
    response.message = "调用成功";
    common.tmElaneInputInterfaceLog($, jsonData, response, "elaneShipTravelData", "亿海蓝_海船行驶轨迹数据接口")
}

/**
 * 亿海蓝【公路】卡车行驶轨迹数据接口
 */
actions.elaneRoadTruckTravelData = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    var json_data = JSON.parse(jsonData);


    logmsg("亿海蓝【公路】卡车行驶轨迹数据接口=====存储gps")
    logmsg("==========json_data============" + json_data);
    common.tmSetGpsFromElane($, json_data);

    response.code = "200";
    response.message = "调用成功";
    common.tmElaneInputInterfaceLog($, jsonData, response, "elaneRoadTruckTravelData", "亿海蓝_【公路】卡车行驶轨迹数据接口")
}
//使用clickhouse存储轨迹数据的公共方法
common.tmSetGpsFromElane = function($, item){
    var list = common.arrayList();
    logmsg("=========item==========" + item)
    var requestId = common.isNullOrEmpty(item.RequestId) ? item.requestId : item.RequestId	//请求⼀票业务的唯⼀标识
    var queryId = common.isNullOrEmpty(item.QueryId) ? item.queryId : item.QueryId	//订阅时亿海蓝返回的唯⼀标志

    var plateNumber = item.PlateNumber	//陆运车牌号
    var pOLCode = item.POLCode
    var pODCode = item.PODCode

    var vesselName = item.vesselName	//海运-船名
    var traceNo = item.traceNo	//海运-跟踪单号
    logmsg("=========requestId==========" + requestId)
    logmsg("=========queryId==========" + queryId)
    logmsg("=========plateNumber==========" + plateNumber)
    logmsg("=========pOLCode==========" + pOLCode)
    logmsg("=========pODCode==========" + pODCode)
    logmsg("=========vesselName==========" + vesselName)
    logmsg("=========traceNo==========" + traceNo)

    var gpsDataSet = new GPSDataSet()

    // gps设备信息
    var gpsDevice = new  GPSDevice();
    var licensePlateNo = common.isNullOrEmpty(traceNo) ? plateNumber : traceNo;
    // 如果是 `GPS` 设备，那么就是设备ID，如果是手机用户，那么就是该登录用户的 `extId`
    gpsDevice.deviceId = (requestId.toString().indexOf('OB')<0) ? requestId : (queryId+licensePlateNo);
    gpsDevice.queryId = queryId;
    gpsDevice.licensePlateNo = licensePlateNo;
    // gpsDevice.requestId = requestId;
    // gpsDevice.queryId = queryId;
    // `GPS` 数据来源类型，由项目自己定义。
    // gpsDevice.deviceType = "elane";
    gpsDevice.deviceType = (requestId.toString().indexOf('OB')<0) ? queryId : (requestId);	//存储订阅唯一标识

    var gpsDataList = new ArrayList()

    gpsDataSet.gpsDevice = gpsDevice
    gpsDataSet.gpsDataList = gpsDataList

    var points = item.Points
    logmsg("=========points==========" + points)
    var time_map = common.hashMap();	//去重同一时间点数据，仅保留一条
    for (var i = 0; i < points.length; i++) {
        var gpsData = new GPSData();
        var timestamp = common.isNullOrEmpty(points[i].Timestamp) ? (common.isNullOrEmpty(points[i].timestamp) ? '' : points[i].timestamp) : points[i].Timestamp.toString().replace(' ','+').replace('T',' ');
        if (!time_map.get(timestamp)) {
            time_map.put(timestamp,1);
        }else {
            continue;
        }
        var lon = common.isNullOrEmpty(points[i].Lon) ? points[i].lon : points[i].Lon;
        var lat = common.isNullOrEmpty(points[i].Lat) ? points[i].lat : points[i].Lat;
        var speed = common.isNullOrEmpty(points[i].Speed) ? points[i].speed : points[i].Speed;
        var direction = common.isNullOrEmpty(points[i].Direction) ? points[i].direction : points[i].Direction;
        var vesselDatasource = points[i].vesselDatasource	//数据来源-岸基：0，卫星：1
        var delete_str = points[i].delete	//删除标识
        var simulationDataFlag = points[i].simulationDataFlag	//补点标识
        var GPS_ID = points[i].GPS_ID	//轨迹点唯⼀标识
        logmsg("=========timestamp==========" + timestamp)
        logmsg("=========lon==========" + lon)
        logmsg("=========lat==========" + lat)
        logmsg("=========speed==========" + speed)
        logmsg("=========direction==========" + direction)
        logmsg("=========parseFloat(direction)==========" + parseFloat(direction))
        logmsg("=========vesselDatasource==========" + vesselDatasource)
        logmsg("=========delete_str==========" + delete_str)
        logmsg("=========simulationDataFlag==========" + simulationDataFlag)
        logmsg("=========GPS_ID==========" + GPS_ID)
        gpsData.latitude = parseFloat(lat);
        gpsData.longitude = parseFloat(lon);
        gpsData.speed = parseFloat(speed);
        gpsData.timestamp = common.isNullOrEmpty(timestamp) ? 0 : parseInt(new Date(timestamp).getTime());

        var additionalInfo = new HashMap();
        additionalInfo.put("electricity",  0);
        // 方向，是浮点数
        additionalInfo.put("direction", parseFloat(direction));
        // 状态，是一个整数
        additionalInfo.put("status" , 0);
        /* 自定义字段：
              *	*	PODCode-----⽬的港-去除
            *	*	POLCode-----始发港-去除
              *	*	queryId-----订阅时亿海蓝返回的唯⼀标志-去除
              *	*	transEquipID-----船名-去除
              *	*	vesselDatasource-----数据来源-岸基：0，卫星：1
              *	*	delete-----删除标识
              *	*	simulationDataFlag-----补点标识
              *	*	GPS_ID-----轨迹点唯⼀标识去除
              */
        // additionalInfo.put("PODCode" , (_isNullOrEmpty(pODCode) ? '' : pODCode));
        // additionalInfo.put("POLCode" , (_isNullOrEmpty(pOLCode) ? '' : pOLCode));
        // additionalInfo.put("queryId" , (_isNullOrEmpty(queryId) ? '' : queryId));
        // additionalInfo.put("transEquipID" , (_isNullOrEmpty(transEquipID) ? '' : transEquipID));
        additionalInfo.put("vesselDatasource" , (common.isNullOrEmpty(vesselDatasource) ? 0 : parseFloat(vesselDatasource)));
        additionalInfo.put("delete" , ((common.isNullOrEmpty(delete_str) || delete_str!='Y') ? 0 : 1));
        additionalInfo.put("simulationDataFlag" , ((common.isNullOrEmpty(simulationDataFlag) || simulationDataFlag!='Y') ? 0 : 1));
        // additionalInfo.put("GPS_ID" , (_isNullOrEmpty(GPS_ID) ? 0 : GPS_ID));
        logmsg("=========additionalInfo==========" + additionalInfo)
        gpsData.additionalInfo = additionalInfo;

        gpsDataSet.gpsDataList.add(gpsData)
    }
    list.add(gpsDataSet)
    logmsg("list================" + list);
    //循环保存数
    for (var index = 0, size = list.size(); index < size; index++) {
        //   print("存入clickhouse=="+common.toJson(list.get(index)))
        $.gpsService.saveGPSDataSet(list.get(index))
        //    print("存入clickhouse=="+common.toJson(list))
    }
}
//判断船名船次是否更新
common.check_m_vol_update=function ($,ob,elaneOceanNode){
    if(!common.isNullOrEmpty(elaneOceanNode.ConveyanceInfo.ConveyanceName) && !common.isNullOrEmpty(elaneOceanNode.ConveyanceInfo.VoyageTripNumber)){
        var m_vsl_voy=elaneOceanNode.ConveyanceInfo.ConveyanceName+"/"+elaneOceanNode.ConveyanceInfo.VoyageTripNumber
        if (ob.m_vsl_voy != m_vsl_voy){
            var change_message="船名船次由"+ob.m_vsl_voy+'更新为'+m_vsl_voy
            $.queryService.createUpdate("tm_order_base").eq("id",ob.id)
                .set("m_vsl_voy",m_vsl_voy).update()
            var shipping_date_log_map=common.hashMap()
            shipping_date_log_map.put("order_base_id",ob.id)
            shipping_date_log_map.put("data_source","elane")
            shipping_date_log_map.put("bl_no",ob.bl_no)
            shipping_date_log_map.put("booking_no",ob.booking_no)
            shipping_date_log_map.put("hbl",ob.hbl)
            shipping_date_log_map.put("ams_no",ob.ams_no)
            shipping_date_log_map.put("entry_ship_no",ob.entry_ship_no)
            shipping_date_log_map.put("is_m_vsl_voy_update","1")
            shipping_date_log_map.put("atd",ob.actual_sail_time)
            shipping_date_log_map.put("etd",ob.etd)
            shipping_date_log_map.put("f_etd",ob.f_etd)
            shipping_date_log_map.put("f_eta",ob.f_eta)
            shipping_date_log_map.put("f_atd",ob.f_atd)
            shipping_date_log_map.put("eta",ob.eta)
            shipping_date_log_map.put("epo",ob.epo)
            shipping_date_log_map.put("epc",ob.epc)
            shipping_date_log_map.put("early_pickup_date",ob.early_pickup_date)
            shipping_date_log_map.put("f_vsl_voy",ob.f_vsl_voy)
            shipping_date_log_map.put("m_vsl_voy",m_vsl_voy)
            shipping_date_log_map.put("change_message",change_message)
            $.queryService.insert("tm_shipping_date_log",shipping_date_log_map)
            //更新驳船预计开船时间,需要重新推送cms报关同步接口
            logmsg("要更新基础订单的船名船次了,基础订单号为"+ob.order_base_no)
            var ob_list= $.queryService.select("tm_order_base_query").eq("order_base_no",ob.order_base_no).findAll()
            common.bulidBlInformationSync($,ob_list)
        }
    }
}