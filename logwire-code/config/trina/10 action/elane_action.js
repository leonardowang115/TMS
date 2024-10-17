function logmsg(msg){
	common.getLogger("elane_action").info("========" + msg + "========");
}

var StringUtils = Java.type("java.lang.String");
var Collections = Java.type("java.util.Collections");
/**
 * 亿海蓝海运发布订阅
 * 订阅成功后更新是否订阅，订阅时间，query_id，同时将信息同步至船期中
 * @author joey.shen 20230214
 */
actions.elaneOceanSubscribe = function($, namespace, request, response){
	var rows = request.body.selectedRows;
	//调用发布订阅公共方法
	var updateList=common.elaneOceanSubscribeCommon($,rows)
	response.message = StringUtils.format("发布订阅：%d 条，成功：%d 条", rows.length, updateList.length);
}

/**
 * 亿海蓝船期发布订阅
 * @author joey.shen 20230214
 */
actions.elaneShipSubscribe = function($, namespace, request, response){
	var rows = request.body.selectedRows;
	var tenantName = $.queryService.select("preference").eq("key", "elane.tenant-name").find().value;
	var updateList = common.arrayList();
	rows.forEach(function(row){
		var subscribeParams = common.hashMap();

		subscribeParams.put("SCAC", row.scac);
		subscribeParams.put("POLCode", row.port_of_departure_code);
		subscribeParams.put("PODCode", row.port_of_destination_code);
		subscribeParams.put("TransportType", "1");
		subscribeParams.put("RequestId", row.id);
		subscribeParams.put("TenantName", tenantName);
		subscribeParams.put("ReferenceData", "");

		// 船期订阅接口调用
		var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ship_subscribe", subscribeParams);
		subscribeResult = JSON.parse(subscribeResult);
		if(subscribeResult.state == "100"){
			// 更新订阅标志位和订阅时间
			row.whether_subscribed = '1';
			row.subscription_date = common.now();
			row.query_id = subscribeResult.queryid;
			updateList.add(row);
		}
	})
	if(updateList.length){
		$.queryService.batchUpdate("ship_schedule", updateList, "whether_subscribed", "subscription_date", "query_id");
	}
	response.message = StringUtils.format("发布订阅：%d 条，成功：%d 条", rows.length, updateList.length);
}

/**
 * 亿海蓝船期信息接收
 * @author joey.shen 20230216
 */
actions.elaneShipPortInfo = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	var data = JSON.parse(jsonData);
	var message;
	var code;

	var shipSchedules = $.queryService.select("ship_schedule").eq("scac", data.scac).eq("port_of_departure_code", data.depportcode).eq("port_of_destination_code", data.arrportcode).eq('whether_subscribed','1').findAll();
	if(shipSchedules.length){
		var ship_schedule = shipSchedules[0];
		data.shipping_id = ship_schedule.id;
		try{
			// 船期明细表1时间格式转换
			data.cutoffportdate = common.isNullOrEmpty(data.cutoffportdate) ? null :common.parseDateTime(data.cutoffportdate, "yyyy-MM-dd HH:mm");
			data.cutoffdocdate = common.isNullOrEmpty(data.cutoffdocdate) ? null :common.parseDateTime(data.cutoffdocdate, "yyyy-MM-dd HH:mm");
			data.cutoffvgmdate = common.isNullOrEmpty(data.cutoffvgmdate) ? null :common.parseDateTime(data.cutoffvgmdate, "yyyy-MM-dd HH:mm");
			data.depportarrive_e = common.isNullOrEmpty(data.depportarrive_e) ? null :common.parseDateTime(data.depportarrive_e, "yyyy-MM-dd HH:mm");
			data.depportarrive_a = common.isNullOrEmpty(data.depportarrive_a) ? null :common.parseDateTime(data.depportarrive_a, "yyyy-MM-dd HH:mm");
			data.depportberth_e = common.isNullOrEmpty(data.depportberth_e) ? null :common.parseDateTime(data.depportberth_e, "yyyy-MM-dd HH:mm");
			data.depportberth_a = common.isNullOrEmpty(data.depportberth_a) ? null :common.parseDateTime(data.depportberth_a, "yyyy-MM-dd HH:mm");
			data.depportdepart_e = common.isNullOrEmpty(data.depportdepart_e) ? null :common.parseDateTime(data.depportdepart_e, "yyyy-MM-dd HH:mm");
			data.depportdepart_a = common.isNullOrEmpty(data.depportdepart_a) ? null :common.parseDateTime(data.depportdepart_a, "yyyy-MM-dd HH:mm");
			data.arrportarrive_e = common.isNullOrEmpty(data.arrportarrive_e) ? null :common.parseDateTime(data.arrportarrive_e, "yyyy-MM-dd HH:mm");
			data.arrportarrive_a = common.isNullOrEmpty(data.arrportarrive_a) ? null :common.parseDateTime(data.arrportarrive_a, "yyyy-MM-dd HH:mm");
			data.arrportberth_e = common.isNullOrEmpty(data.arrportberth_e) ? null :common.parseDateTime(data.arrportberth_e, "yyyy-MM-dd HH:mm");
			data.arrportberth_a = common.isNullOrEmpty(data.arrportberth_a) ? null :common.parseDateTime(data.arrportberth_a, "yyyy-MM-dd HH:mm");
			data.updatedate = common.isNullOrEmpty(data.updatedate) ? null :common.parseDateTime(data.updatedate, "yyyy-MM-dd HH:mm");

			$.queryService.insert("ship_schedule_line_one", data);

			data.transitship.forEach(function(row){
				row.shipping_id = ship_schedule.id;
				row.shiping_line_one_id = data.id;
				// 船期明细表2时间格式转换
				row.arrive_e = common.isNullOrEmpty(row.arrive_e) ? null :common.parseDateTime(row.arrive_e, "yyyy-MM-dd HH:mm");
				row.arrive_a = common.isNullOrEmpty(row.arrive_a) ? null :common.parseDateTime(row.arrive_a, "yyyy-MM-dd HH:mm");
				row.berth_e = common.isNullOrEmpty(row.berth_e) ? null :common.parseDateTime(row.berth_e, "yyyy-MM-dd HH:mm");
				row.berth_a = common.isNullOrEmpty(row.berth_a) ? null :common.parseDateTime(row.berth_a, "yyyy-MM-dd HH:mm");
				row.depart_e = common.isNullOrEmpty(row.depart_e) ? null :common.parseDateTime(row.depart_e, "yyyy-MM-dd HH:mm");
				row.depart_a = common.isNullOrEmpty(row.depart_a) ? null :common.parseDateTime(row.depart_a, "yyyy-MM-dd HH:mm");

			})
			$.queryService.batchInsert("ship_schedule_line_two", data.transitship);
			message = "成功接收";
			code = "200";
			//根据船期id查找对应的基础订单
			var ob_list=$.queryService.select("order_base").eq("ship_schedule_id",data.shipping_id).findAll()
			if (ob_list.length){
				//更新对应基础订单的预计到港时间
				$.queryService.createUpdate("order_base").eq("ship_schedule_id",data.shipping_id).set("eta",data.arrportarrive_e).update()
				//更新对应运单的预计到港时间
				$.queryService.createUpdate("shipment").eq("order_base_gid",ob_list[0].order_base_gid).set("attribute_date8",data.arrportarrive_e).update()
				//重新调用wms装车计划接口
				var sp_list=$.queryService.select("shipment_query").eq("order_base_gid",ob_list[0].order_base_gid).in("attribute_number4","1,3").eq("is_outgoing","0").findAll()
				common.resolve_loading_plan_result($,sp_list)
			}
		}catch(e){
			logmsg(e)
			code = "201";
			message = "接收失败，请检查类型";
		}
	}else{
		code = "202";
		message = "未找到符合的SCAC、起运港、目的港的船期订阅记录"
	}
	response.code = code;
	response.message = message;
	common.elaneInputInterfaceLog($, jsonData, response, "elaneShipPortInfo", "亿海蓝_船期_信息获取")
}

/**
 * 亿海蓝海运节点动态反馈
 * @author joey.shen 20230217
 */
actions.elaneOceanNodeFeedback = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;

	logmsg("=======异步之前的语句")
	/*$.doInNewThreadWithoutResult(function() {
		logmsg("=======新进程的语句")
		rows.forEach(function(row){
			// 亿海蓝节点数组中为按时间倒序
			// 而节点保存方法中逻辑会按照顺序保存
			// 此处需要将节点顺序反转
			common.arrayListReverse(row.TraceDetails);
			// 根据基础订单号+集装箱号查询运单
			var shipments =  $.queryService.select("shipment").eq("order_base_gid", row.RequestId).eq("attribute13", row.ContainerNo).findAll("shipment_gid","current_node","attribute9","attribute10",
				"attribute11","attribute13","attribute14","user_defined1_icon_gid","order_base_gid","attribute_number4");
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
			//response.code = "400";
			//response.message = e;
		}
	});*/
	//异步执行更新运单节点明细的方法
	var task = $.newTaskContext('elaneOceanNodeFeedback_task')
	var args=[]
	args[0]=jsonData
	$.task(task, args)
	logmsg("=======异步之后的语句")
	response.code = "200";
	response.message = "接收成功";
	//记录接口日志
	common.elaneInputInterfaceLog($, jsonData, response, "elaneOceanNodeFeedback", "亿海蓝_海运_节点_反馈")
}

/**
 * 亿海蓝海运预警
 * @author joey.shen 20230220
 */
actions.elaneOceanWarning = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	var rows = JSON.parse(jsonData);
	rows.forEach(function(row){
		// TODO 数据处理
	})

	// 后续操作
	response.code = "200";
	response.message = "接收成功";
	common.elaneInputInterfaceLog($, jsonData, response, "elane_ocean_warning", "亿海蓝海运预警")
}

/**
 * 亿海蓝海运地图
 * 地图链接：海运地图url?tenantid=xxxx&queryid=xxx
 * 海运地图url和tenantid均来源于首选项
 * queryid来源于订单订阅时返回的数据
 * @author joey.shen 20230221
 */
actions.getElaneOceanMap = function($, namespace, request, response){
	var path = $.queryService.select("preference").eq("key", "elane.ocean.map-path").find().value;
	var tenantid = $.queryService.select("preference").eq("key", "elane.ocean.map-tenant-id").find().value;
	var queryid = request.body.selectedRows[0].query_id;
	var url = path + "?tenantid=" + tenantid + "&queryid=" + queryid +"&token=" + common.getElaneMapToken($, "map");
	response.code = "open";
	response.data = {
		url: url
	}
}

/**
 * 亿海蓝船期地图
 * 地图链接：船期地图url?tenantid=xxxx
 * 海运地图url和tenantid均来源于首选项
 * @author joey.shen 20230221
 */
actions.getElaneShipMap = function($, namespace, request, response){
	var path = $.queryService.select("preference").eq("key", "elane.ship.map-path").find().value;
	var tenantid = $.queryService.select("preference").eq("key", "elane.ship.map-tenant-id").find().value;
	var url = path + "?tenantid=" + tenantid +"&token=" + common.getElaneMapToken($, "map");
	response.code = "open";
	response.data = {
		url: url
	}
}

/**
 * 亿海蓝陆运地图
 * 地图链接：陆运地图url?tenantid=xxxx&queryid=xxx
 * 海运地图url和tenantid均来源于首选项
 * queryid来源于订单订阅时返回的数据
 * @author joey.shen 20230221
 */
actions.getElaneRoadMap = function($, namespace, request, response){
	var path = $.queryService.select("preference").eq("key", "elane.road.map-path").find().value;
	var tenantid = $.queryService.select("preference").eq("key", "elane.road.map-tenant-id").find().value;
	var queryid = request.body.selectedRows[0].query_id;
	var url = path + "?tenantid=" + tenantid + "&queryid=" + queryid +"&token=" + common.getElaneMapToken($, "map");
	response.code = "open";
	response.data = {
		url: url
	}
}

/**
 * OTM运输地点同步至亿海蓝
 * @author joey.shen 20230302
 */
 // 23-03-16 gaoyang 增加otm界面调用handler-httpHandlers.otmUpdateLocationToElane(elane_handler)
 // 逻辑调整时需要同步修改对应handler，后续可以考虑提取逻辑代码，写入common方法中
actions.updateLocationToElane = function($, namespace, request, response){
	//var data = request.body.selectedRows[0];
	var datas = request.body.selectedRows;

	var fenceType = '12';// 默认为其他
    var message=""
	var messageType=""
	datas.forEach(function (data) {
		//调用location更新到亿海蓝的方法
		var result=common.locationSyncToElane($,data,fenceType)
		result = JSON.parse(result);
		logmsg("the result is "+common.toJson(result))
		if(result.status == "0"){
			if (common.isNullOrEmpty(data.attribute14)){
				data.put("attribute14", result.data.fenceNo)
			}
			var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", result.data.fenceStatus);
			data.put("attribute15", fenceLabel);
			data.put("radius", result.data.radius);
			data.put("shape", result.data.shape);
			data.put("path", result.data.path);
			if (!common.isNullOrEmpty(result.data.lat)){
				data.put("elane_lat",result.data.lat)
			}
			if (!common.isNullOrEmpty(result.data.lng)){
				data.put("elane_lng",result.data.lng)
			}
			$.queryService.update("location", data);
			//response.message = "运输地点同步成功";
			message+=data.location_xid+"运输地点同步成功;"
		}else{
			//response.message = "运输地点同步失败";
			message+=data.location_xid+"运输地点同步失败;"
			if(result.msg){
				//response.message = "亿海蓝系统："+result.msg;
				message+="亿海蓝系统："+result.msg+';'
			}
			//response.messageType= "error";
			messageType="error"
		}
	})
	response.message=message
	response.messageType=messageType


}

/**
 * 亿海蓝电子围栏界面
 * 1.更新围栏状态为地点待同步
 * 2.跳转地图页面
 * @author joey.shen 20230221
 */
actions.setElaneFence = function($, namespace, request, response){
	var data = request.body.selectedRows[0];
	var locationGid = data.location_gid;
	var fenceNo = data.attribute14;
	url = "/l/elaneLocationPage/edit" + "?id=" + locationGid + "&doorNo=" + fenceNo;
	data.put("attribute15", "地点待同步");
	$.queryService.update("location", data, "attribute15");
	response.code = "redirect";
	response.data = url;
}

/**
 * 亿海蓝陆运发布订阅
 * @author joey.shen 20230222
 */
actions.elaneRoadSubscribe = function($, namespace, request, response){
	var rows = request.body.selectedRows;
	var aux = request.body.aux;
	//调用公路订阅公共方法
	var updateList=common.elaneRoadSubscribeCommon($,rows,aux)
	if (typeof updateList =='string'){
		response.message=updateList
		response.messageType='error'
	}else{
		response.message = StringUtils.format("发布订阅：%d 条，成功：%d 条", rows.length, updateList.length);
	}
}

/**
 * 亿海蓝陆运节点动态反馈
 * @author joey.shen 20230222
 */
actions.elaneRoadNodeFeedback = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	//var rows = JSON.parse(jsonData);
	var row = JSON.parse(jsonData);
	var eventList = common.arrayList();
	//rows.forEach(function(row){
		var shipmentMap = common.hashMap();
		var traceDetails = common.arrayList();

		// 表头信息封装
	    logmsg("========传入的参数为"+common.toJson(row))
		var shipment = $.queryService.select("shipment").eq("shipment_gid", row.RequestId).find();
	    if (common.isNullOrEmpty(shipment)){
			response.code = "400";
			response.message = "传入的运单号RequestId在系统中查不到对应运单,请检查";
		}else{
			shipmentMap.put("shipment_gid", shipment.shipment_gid);
			shipmentMap.put("current_node", shipment.current_node);
			shipmentMap.put("attribute9", shipment.attribute9);
			shipmentMap.put("attribute10", shipment.attribute10);
			shipmentMap.put("attribute11", shipment.attribute11);
			shipmentMap.put("attribute13", shipment.attribute13);
			shipmentMap.put("attribute14", shipment.attribute14);
			shipmentMap.put("user_defined1_icon_gid", shipment.user_defined1_icon_gid);
			shipmentMap.put("order_base_gid", shipment.order_base_gid);
			shipmentMap.put("attribute_number4", shipment.attribute_number4);

			// 亿海蓝节点数组中为按时间倒序
			// 而节点保存方法中逻辑会按照顺序保存
			// 此处需要将节点顺序反转
			common.arrayListReverse(row.TraceDetails);

			// 节点信息转换
			row.TraceDetails.forEach(function(node){
				var logwire_node=common.elaneRoadToLogwireNode($,node, shipment)
				//存在有效的节点才添加节点信息
				if (!common.isNullOrEmpty(logwire_node.bl_event_code)){
					traceDetails.add(logwire_node);
				}
			})

			shipmentMap.put("traceDetails", traceDetails);
			eventList.add(shipmentMap);
			try {
				// 调用批量更新节点方法
				logmsg("========调用更新节点方法之前的数据为"+common.toJson(eventList))
				if (traceDetails.length>0){
					//有节点需要更新时才更新
					common.sp_update_progress_for_interface($, eventList, "follow_interface",shipment.shipment_gid);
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
	common.elaneInputInterfaceLog($, jsonData, response, "elaneRoadNodeFeedback", "亿海蓝_陆运_节点_反馈");
}

/**
 * 亿海蓝获取运输任务
 * @author joey.shen 20230301
 */
actions.transportTaskForElane = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	var row = JSON.parse(jsonData);
	var returnDatas = common.arrayList();
	var orderBaseGid = row.order_base_id;
	var containerNos = row.container_no.split(";"); // 集装箱号
	var containerNoList = common.arrayList();
	var message=""
	for(var i = 0; i < containerNos.length; i++){
			containerNoList.add(containerNos[i])
	}
	var inco_term_gid=null
	var inco_term_gid_list=$.queryService.select("order_base").eq("order_base_gid", orderBaseGid).findAll("inco_term_gid")
	if (inco_term_gid_list.length){
		inco_term_gid=inco_term_gid_list[0].inco_term_gid
	}
	var shipments=null
	if (inco_term_gid=="FOB"){
		//如果贸易条款为FOB
		shipments = $.queryService.select("shipment").eq("order_base_gid", orderBaseGid).in("attribute13", containerNoList).eq("attribute_number4", 1).findAll("shipment_gid","attribute1","attribute2","attribute3","attribute4","attribute5","attribute11","attribute13","attribute_date2","attribute_date4","user_defined1_icon_gid","shipment_xid");
	}else{
		// 根据 基础订单号+集装箱号+公路类型运输 查找运单
		shipments = $.queryService.select("shipment").eq("order_base_gid", orderBaseGid).in("attribute13", containerNoList).eq("attribute_number4", 2).findAll("shipment_gid","attribute1","attribute2","attribute3","attribute4","attribute5","attribute11","attribute13","attribute_date2","attribute_date4","user_defined1_icon_gid","shipment_xid");
	}
	//更新运单明细列表
	var final_update_list=common.arrayList()
    //获取所有的地点信息 把没同步的地点都进行同步
	var location_gid_list=new java.util.HashSet()
	shipments.forEach(function (shipment) {
		var shipmentLines = $.queryService.select("shipment_lineQuery").eq("shipment_gid", shipment.shipment_gid).findAll("source_location_gid","sour__attribute14","dest__attribute14","dest_location_gid");
		shipmentLines.forEach(function (line) {
			if (common.isNullOrEmpty(line.sour__attribute14) && !common.isNullOrEmpty(line.source_location_gid)){
				location_gid_list.add(line.source_location_gid)
			}
			if (common.isNullOrEmpty(line.dest__attribute14) && !common.isNullOrEmpty(line.dest_location_gid)){
				location_gid_list.add(line.dest_location_gid)
			}
		})
	})
	var location_gid_array_list=common.arrayList()
	location_gid_list.forEach(function (location) {
		location_gid_array_list.add(location)
	})
	if (location_gid_array_list.length){
		var location_list=$.queryService.select("locationQuery").in("location_gid",location_gid_array_list).findAll()
		if (location_list.length){
			var result=null
			var location_update_list=common.arrayList()
			location_list.forEach(function (location) {
				try {
					result = common.locationSyncToElane($, location, "12")
				} catch (e) {
					message+=e
					result=null
				}
				if (result!=null){
					result = JSON.parse(result);
					if(result.status == "0"){
						var update_map=common.hashMap()
						update_map.put("attribute14", result.data.fenceNo)
						update_map.put("location_gid", location.location_gid)
						var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", result.data.fenceStatus);
						update_map.put("attribute15", fenceLabel);
						update_map.put("radius", result.data.radius);
						update_map.put("shape", result.data.shape);
						update_map.put("path", result.data.path);
						update_map.put("elane_lat", result.data.lat)
						update_map.put("elane_lng", result.data.lng)
						location_update_list.add(update_map)
					}else{
						message+=location.location_xid+result.msg
					}
				}
			})
			if (location_update_list.length){
				$.queryService.batchUpdate("location", location_update_list,"attribute14","attribute15","radius","shape","path","elane_lat","elane_lng");
			}
		}
	}
	//shipments = $.queryService.select("shipment").eq("order_base_gid", orderBaseGid).in("attribute13", containerNoList).eq("attribute_number4", 2).findAll("shipment_gid","attribute1","attribute2","attribute3","attribute4","attribute5","attribute11","attribute13","attribute_date2","attribute_date4","user_defined1_icon_gid");
	shipments.forEach(function(shipment){
		    var return_falg=true;
		    /*if (shipment.user_defined1_icon_gid=='TRINA.BS_CONFIRMED'){
				message+=shipment.shipment_xid+"运单状态为已确认;"
			}*/
		    if (common.isNullOrEmpty(shipment.attribute11)){
				message+=shipment.shipment_xid+"运单车牌号为空;"
			}
			// 运单数据不为空且状态不为确认并且车牌号不为空
			if(shipment  && common.isNullOrEmpty(shipment.attribute11)==false){
				var shipmentData = common.hashMap();
				var shipmentLineList = common.arrayList();

				// 运单数据封装
				shipmentData.put("order_base_id", row.order_base_id);
				shipmentData.put("shipment_id", shipment.shipment_gid);
				shipmentData.put("container_no", shipment.attribute13);
				shipmentData.put("car_number", shipment.attribute11);
				shipmentData.put("attribute1", shipment.attribute1);
				shipmentData.put("attribute2", shipment.attribute2);
				shipmentData.put("attribute3", shipment.attribute3);
				shipmentData.put("attribute4", shipment.attribute4);
				shipmentData.put("attribute5", shipment.attribute5);

				shipmentData.put("shipment_line", shipmentLineList);
				// 明细数据封装
				var shipmentLines = $.queryService.select("shipment_lineQuery").eq("shipment_gid", shipment.shipment_gid).ne("scp_deleted","Y").findAll();
				shipmentLines.forEach(function(shipmentLine){
					var map = common.hashMap();
					map.put("line_id", shipmentLine.id);
					map.put("early_pickup_date", shipment.attribute_date2);// 取头上预计提货时间
					map.put("estimated_delivery_time", shipment.attribute_date4);// 头上的预计到达时间
					// 发货地
					//如果亿海蓝编码为空,则先进行地点同步获取到亿海蓝编码之后返回
					if(common.isNullOrEmpty(shipmentLine.sour__attribute14)){
						return_falg=false
					}
					map.put("source_location_gid", shipmentLine.sour__attribute14);
					map.put("original_location", shipmentLine.sour__location_xid);//发货地名称
					map.put("source_province", shipmentLine.sour__provice_code);
					map.put("source_city", shipmentLine.sour__city);
					map.put("source_destination", shipmentLine.sour__description);

					// 收货地
					if(common.isNullOrEmpty(shipmentLine.dest__attribute14)){
						return_falg=false
					}
					map.put("dest_location_gid", shipmentLine.dest__attribute14);
					map.put("dest_location_name", shipmentLine.dest__location_xid);//
					map.put("receiving_province", shipmentLine.dest__provice_code);
					map.put("receiving_city", shipmentLine.dest__city);
					map.put("destination", shipmentLine.dest__description);

					// 预留字段
					map.put("attribute1", shipmentLine.attribute1);
					map.put("attribute2", shipmentLine.attribute2);
					map.put("attribute3", shipmentLine.attribute3);
					map.put("attribute4", shipmentLine.attribute4);
					map.put("attribute5", shipmentLine.attribute5);

					shipmentLineList.add(map);
					shipmentLine.put("pol_code",shipmentLine.sour__attribute14)
					shipmentLine.put("pod_code",shipmentLine.dest__attribute14)
					final_update_list.add(shipmentLine)
				})
				if(return_falg){
					returnDatas.add(shipmentData);
				}
			}
		})
	if (shipments.size()<=0){
		message+="根据此基础订单号和集装箱号未查询到运单"
	}
	response.code = "200";
	response.data = returnDatas;
	if(!common.isNullOrEmpty(message)){
		response.message = message;
		response.code = "500";
	}
	//查找是否有对应的海运运单,有的话更新海运运单已订阅表
	returnDatas.forEach(function (data) {
		//更新查询到的运单的订阅标记
		$.queryService.createUpdate("shipment").eq("shipment_gid", data.shipment_id).set("whether_subscribed","1").update()
		var order_release_gid=$.queryService.select("order_movement").eq("shipment_gid",data.shipment_id).find()
		var other_shipment_gids=$.queryService.select("order_movement_query").eq("order_release_gid",order_release_gid.order_release_gid).ne("shipment_gid",data.shipment_id).ne("sm__attribute_number4","4").findAll()
		//把对应海运运单的订阅标记更新上
		if (other_shipment_gids.length){
			$.queryService.createUpdate("shipment").eq("shipment_gid", other_shipment_gids[0].sm__shipment_gid)
				.set("whether_subscribed","1").update()
		}
	})
	//更新运单明细上的亿海蓝编码
	if (final_update_list.length){
		$.queryService.batchUpdate("shipment_line", final_update_list, "pol_code","pod_code")
	}
	common.elaneInputInterfaceLog($, jsonData, response, "transportTaskForElane", "亿海蓝获取运输任务","4");
}
/**
 * 亿海蓝【公路+海运】预警接口
 * @author lwl 20230317
 */
actions.elaneWarning = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	//var data = JSON.parse(jsonData);

	response.code = "200";
	response.message = "调用成功";
	//common.elaneInputInterfaceLog($, jsonData, response, "elaneWarning", "亿海蓝_预警接口","3")
}

/**
 * 亿海蓝【公路+海运】海船行驶轨迹数据接口
 * @author lwl 20230317
 */
actions.elaneShipTravelData = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	var data = JSON.parse(jsonData);

	var json_list = data.Data;
	logmsg("亿海蓝【公路+海运】海船行驶轨迹数据接口=====存储gps")
	logmsg("==========json_list============" + json_list);
	common.setGpsFromElane($, json_list);

	response.code = "200";
	response.message = "调用成功";
	common.elaneInputInterfaceLog($, jsonData, response, "elaneShipTravelData", "亿海蓝_海船行驶轨迹数据接口","3")
}

/**
 * 亿海蓝【公路+海运】卡车行驶轨迹数据接口
 * @author lwl 20230317
 */
actions.elaneTruckTravelData = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	var data = JSON.parse(jsonData);

	var json_list = data.Data;
	logmsg("亿海蓝【公路+海运】卡车行驶轨迹数据接口=====存储gps")
	logmsg("==========json_list============" + json_list);
	common.setGpsFromElane($, json_list);

	response.code = "200";
	response.message = "调用成功";
	common.elaneInputInterfaceLog($, jsonData, response, "elaneTruckTravelData", "亿海蓝_【公路+海运】卡车行驶轨迹数据接口","3")
}

/**
 * 亿海蓝【公路】卡车行驶轨迹数据接口
 * @author lwl 20230317
 */
actions.elaneRoadTruckTravelData = function($, namespace, request, response){
	var jsonData = request.body.selectedRows[0].body;
	var data = JSON.parse(jsonData);

	var json_list = common.arrayList();
	json_list.add(data);
	logmsg("亿海蓝【公路】卡车行驶轨迹数据接口=====存储gps")
	logmsg("==========json_list============" + json_list);
	common.setGpsFromElane($, json_list);

	response.code = "200";
	response.message = "调用成功";
	common.elaneInputInterfaceLog($, jsonData, response, "elaneRoadTruckTravelData", "亿海蓝_【公路】卡车行驶轨迹数据接口","3")
}

/**
 * 亿海蓝海运发布订阅接口公共方法
 * 订阅成功后更新是否订阅，订阅时间，query_id，同时将信息同步至船期中
 * @author lwl 20230329
 */
common.elaneOceanSubscribeCommon=function ($,rows) {
	var updateList = common.arrayList();
	var tenantName = $.queryService.select("preference").eq("key", "elane.tenant-name").find().value;

	// 数据校验
	for(var i = 0; i < rows.length; i++){
		var row = rows[i];
		if(common.isNullOrEmpty(row.inspection_number)){
			throw "选中数据中存在船公司为空,不能进行订阅"
		}
		if(common.isNullOrEmpty(row.bl_no || row.booking_no)){
			throw "选中数据中存在提单号和订舱号为空,不能进行订阅"
		}
	}

	rows.forEach(function(row){
		var subscribeParams = common.hashMap();

		var vessel = $.queryService.select("vessel").eq("vessel_xid", row.inspection_number).findAll();// 船公司
		var polPort = $.queryService.select("portQuery").eq("location_xid", row.portofl__location_xid).findAll();// 起运港
		var podPort = $.queryService.select("portQuery").eq("location_xid", row.portofd__location_xid).findAll();// 目的港

		// 优先使用提单
		if(row.bl_no){
			subscribeParams.put("TraceNo", row.bl_no);
			subscribeParams.put("RouteType", "BL");
		}else{
			subscribeParams.put("TraceNo", row.booking_no);
			subscribeParams.put("RouteType", "BKG");
		}

		subscribeParams.put("SCAC", vessel[0].imo_number);
		if (polPort.length){
			subscribeParams.put("POLCode", polPort[0].attribute7)
		}
		if (podPort.length){
			subscribeParams.put("PODCode", podPort[0].attribute7)
		}
		subscribeParams.put("RequestId", row.order_base_gid);
		subscribeParams.put("TenantName", tenantName);
		subscribeParams.put("ReferenceData", common.hashMap());

		// 海运订阅接口协议调用
		logmsg("====海运订阅接口接口入参为====="+common.toJson(subscribeParams))
		var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ocean_subscribe", subscribeParams);
		subscribeResult = JSON.parse(subscribeResult);
		if(subscribeResult.state == "100" || subscribeResult.state == "209"){
			row.whether_subscribed = 1;
			row.subscription_date = common.now();
			row.query_id = subscribeResult.queryId;

			// 添加船公司id，起运港xid，目的港xid
			row.put("shipping_company_id", row.inspection_number);
			//row.put("port_of_departure_name", row.port_of_departure);
			row.put("port_of_departure_name", row.portofl__location_xid);
			//row.put("port_of_destination_name", row.destination_port);
			row.put("port_of_destination_name", row.portofd__location_xid);

			updateList.add(row);
		}else{
			throw subscribeResult.message
		}

	})
	logmsg("===========船期信息为"+common.toJson(updateList))
	if(updateList.length){
		// 2023-03-20 gaoyang 增加返回值-船期id，用于存入基础订单上
		updateList = common.orderBaseInsertShipSchedule($, updateList);// 同步保存至船期
		$.queryService.batchUpdate("order_base", updateList, "whether_subscribed", "subscription_date", "query_id", "ship_schedule_id");
	}
	return updateList
}

/**
 * 亿海蓝陆运发布订阅公共方法
 * @author lwl 20230329
 */
common.elaneRoadSubscribeCommon = function($, rows,aux){
	var tenantName = $.queryService.select("preference").eq("key", "elane.tenant-name").find().value;
	var updateList = common.arrayList();
	var message=""
	var actual_eta_etd_time=""
	rows.forEach(function(row){
		var polCode = "";
		var podCode = "";
		var subscribeParams = common.hashMap();
		var referenceData = common.hashMap();

		if(common.isNullOrEmpty(row.attribute11)){
			message= "运单号为"+row.shipment_gid+"车牌号为空,不能订阅"
		}
		subscribeParams.put("TraceNo", row.attribute11);
		subscribeParams.put("SCAC", "");
		subscribeParams.put("ContainerNo", "");

		subscribeParams.put("BusinessType", "");
		subscribeParams.put("RouteType", "TRUCK");
		subscribeParams.put("RequestId", row.shipment_gid);
		subscribeParams.put("TenantName", tenantName);
		var shipmentLines = $.queryService.select("spl_interface_query").eq("shipment_gid", row.shipment_gid).ne("scp_deleted","Y").findAll();
		shipmentLines.forEach(function(shipmentLine){
			if (!common.isNullOrEmpty(shipmentLine.sour__attribute14)){
				polCode += shipmentLine.sour__attribute14 + ",";
				shipmentLine.put("pol_code",shipmentLine.sour__attribute14)
				logmsg("=======明细起始地亿海蓝编码"+shipmentLine.sour__attribute14)
			}else if(!common.isNullOrEmpty(shipmentLine.source_location_gid)){
				//表示地址没同步,需要先进行同步
				logmsg("=======明细起始地gid为"+shipmentLine.source_location_gid)
				var location_list=$.queryService.select("locationQuery").eq("location_gid",shipmentLine.source_location_gid).findAll()
				logmsg("=======查询到的地址数据为"+location_list.length)
				if (location_list.length){
					var result=common.locationSyncToElane($,location_list[0],"12")
					logmsg("=======同步返回的结果为"+result)
					result = JSON.parse(result);
					var task = $.newTaskContext('update_elane_location_task')
					var args=[]
					args[0]=common.toJson(result)
					args[1]=location_list[0]
					$.task(task, args)
					if(result.status == "0"){
						location_list[0].put("attribute14", result.data.fenceNo)
						var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", result.data.fenceStatus);
						location_list[0].put("attribute15", fenceLabel);
						location_list[0].put("radius", result.data.radius);
						location_list[0].put("shape", result.data.shape);
						location_list[0].put("path", result.data.path);
						if (!common.isNullOrEmpty(result.data.lat)){
							location_list[0].put("elane_lat", result.data.lat)
						}
						if (!common.isNullOrEmpty(result.data.lng)){
							location_list[0].put("elane_lng", result.data.lng)
						}
						$.queryService.update("location", location_list[0],"attribute14","attribute15","radius","shape","path","elane_lat","elane_lng");
						polCode += location_list[0].attribute14 + ",";
						logmsg("========polcode为"+polCode)
						shipmentLine.put("pol_code",location_list[0].attribute14)
					}
				}
			}
			if (!common.isNullOrEmpty(shipmentLine.dest__attribute14)){
				podCode += shipmentLine.dest__attribute14 + ",";
				shipmentLine.put("pod_code",shipmentLine.dest__attribute14)
				logmsg("=======明细目的地亿海蓝编码"+shipmentLine.dest__attribute14)
			}else if(!common.isNullOrEmpty(shipmentLine.dest_location_gid)){
				//表示地址没同步,需要先进行同步
				logmsg("=======明细目的地gid为"+shipmentLine.dest_location_gid)
				var location_list=$.queryService.select("locationQuery").eq("location_gid",shipmentLine.dest_location_gid).findAll()
				logmsg("=======查询到的明细地址数据为"+location_list.length)
				if (location_list.length){
					var result=common.locationSyncToElane($,location_list[0],"12")
					logmsg("=======返回结果为"+result)
					result = JSON.parse(result);
					var task = $.newTaskContext('update_elane_location_task')
					var args=[]
					args[0]=common.toJson(result)
					args[1]=location_list[0]
					$.task(task, args)
					if(result.status == "0"){
						location_list[0].put("attribute14", result.data.fenceNo)
						var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", result.data.fenceStatus);
						location_list[0].put("attribute15", fenceLabel);
						location_list[0].put("radius", result.data.radius);
						location_list[0].put("shape", result.data.shape);
						location_list[0].put("path", result.data.path);
						if (!common.isNullOrEmpty(result.data.lat)){
							location_list[0].put("elane_lat", result.data.lat)
						}
						if (!common.isNullOrEmpty(result.data.lng)){
							location_list[0].put("elane_lng", result.data.lng)
						}
						$.queryService.update("location", location_list[0],"attribute14","attribute15","radius","shape","path","elane_lat","elane_lng");
						podCode += location_list[0].attribute14 + ",";
						shipmentLine.put("pod_code",location_list[0].attribute14)
					}
				}
			}
		})
		subscribeParams.put("POLCode", polCode.substring(0, polCode.length-1));
		subscribeParams.put("PODCode", podCode.substring(0, podCode.length-1));
		if(common.isNullOrEmpty(polCode) || common.isNullOrEmpty(podCode)){
			//throw "运单号为"+row.shipment_gid+"明细的始发地或起始地为空,不能订阅"
			message="运单号为"+row.shipment_gid+"明细的发货地或收货地为空,不能订阅"
		}
		if (aux && !common.isNullOrEmpty(aux.actual_delivery_time)){
			referenceData.put("LoadDate", common.formatDateTime(aux.actual_delivery_time, "yyyy-MM-dd HH:mm"));
			actual_eta_etd_time=common.formatDateTime(aux.actual_delivery_time, "yyyy-MM-dd HH:mm:ss")
		}else{
			referenceData.put("LoadDate", row.attribute_date2==null?null:common.formatDateTime(row.attribute_date2, "yyyy-MM-dd HH:mm"));
		}
		if (aux && !common.isNullOrEmpty(aux.actual_arrive_time)){
			referenceData.put("DischargeDate", common.formatDateTime(aux.actual_arrive_time, "yyyy-MM-dd HH:mm"));
			actual_eta_etd_time=common.isNullOrEmpty(actual_eta_etd_time)?common.formatDateTime(aux.actual_arrive_time, "yyyy-MM-dd HH:mm:ss"):actual_eta_etd_time+";"+common.formatDateTime(aux.actual_arrive_time, "yyyy-MM-dd HH:mm:ss")
		}else{
			referenceData.put("DischargeDate", row.attribute_date4==null?null:common.formatDateTime(row.attribute_date4, "yyyy-MM-dd HH:mm"));
		}
		subscribeParams.put("ReferenceData", referenceData);
		logmsg("陆运订阅接口the params is"+common.toJson(subscribeParams));
		// 陆运订阅接口调用
		if (common.isNullOrEmpty(message)){
			var subscribeResult=null;
			try {
				subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_road_subscribe", subscribeParams);
			} catch (e) {
				logmsg("======公路订阅报错为"+e)
			}
			if (!common.isNullOrEmpty(subscribeResult)){
				subscribeResult = JSON.parse(subscribeResult);
				if(subscribeResult.State == "100"){
					row.whether_subscribed = "1";
					row.subscription_date = common.now();
					row.query_id = subscribeResult.Queryid;
					row.actual_eta_etd_time=actual_eta_etd_time
					updateList.add(row);
					//更新明细上的亿海蓝编码
					$.queryService.batchUpdate("shipment_line", shipmentLines,"pol_code","pod_code")
				}else{
					message= subscribeResult.Message
				}
			}
		}
	})
	if (updateList.length){
		$.queryService.batchUpdate("shipment", updateList, "whether_subscribed", "subscription_date", "query_id","actual_eta_etd_time");
	}
	if (common.isNullOrEmpty(message)){
		return updateList
	}else{
		return message
	}
}
/*地点更新到亿海蓝的公共方法
* data:单条地址信息
* fenceType：默认的类型*/
common.locationSyncToElane=function($,data,fenceType){
	var appId = $.queryService.select("preference").eq("key", "elane.fence.app-id").find().value;
	var appSecret = $.queryService.select("preference").eq("key", "elane.fence.app-secret").find().value;
	var fenceMap = common.hashMap();
	if(common.isNullOrEmpty(data.attribute5)){
		throw data.location_xid+"的地点类型不能为空！"
	}
	if(common.isNullOrEmpty(data.location_name)){
		throw  data.location_xid+"的地点名称不能为空！"
	}
	if(common.isNullOrEmpty(data.description)){
		throw  data.location_xid+"的地点详细地址不能为空！"
	}

	if(data.attribute5 == "仓库工厂"){
		fenceType = "5";// 对应亿海蓝工厂
	}else if(data.attribute5 == "仓库"){
		fenceType = "4";// 对应亿海蓝仓库
	}else if(data.attribute5 == "客商"){
		fenceType = "12";// 对应亿海蓝其他
	}else if(data.attribute5 == "交通港"){
		fenceType = "1";// 对应亿海蓝港口
	}
	fenceMap.put("fenceType", fenceType);// 地点类型
	fenceMap.put("name", data.location_xid);// 地点名称
	fenceMap.put("pointPlaceDetail", data.description);// 地点详细地址
	fenceMap.put("appId", appId);// 亿海蓝应用id
    if (!common.isNullOrEmpty(data.attribute14)){
		fenceMap.put("fenceNo", data.attribute14)
	}
	if (!common.isNullOrEmpty(data.path)){
		fenceMap.put("path", data.path)
	}
	if (!common.isNullOrEmpty(data.radius)){
		fenceMap.put("radius", data.radius)
	}
	if (!common.isNullOrEmpty(data.shape)){
		fenceMap.put("shape", data.shape)
	}
	var sign = common.createFenceSign(fenceMap, appSecret)// 生成电子围栏签名
	fenceMap.put("sign", sign);
	var result = $.getSpringBean("AdapterProtocolService").output(null, "update_location_to_elane", fenceMap);
	return result
}

/**
 * 亿海蓝海运看板
 * 地图链接：海运地图url?tenantid=xxxx&token=xxx
 * 海运地图url和tenantid均来源于首选项
 * @author lwl 20230506
 */
actions.getElaneDashBoardMap = function($, namespace, request, response){
	var path = $.queryService.select("preference").eq("key", "elane.ocean.map-path").find().value;
	var tenantid = $.queryService.select("preference").eq("key", "elane.ocean.map-tenant-id").find().value;
	var url = path + "?tenantid=" + tenantid  +"&token=" + common.getElaneMapToken($, "map");
	response.code = "open";
	response.data = {
		url: url
	}
}
