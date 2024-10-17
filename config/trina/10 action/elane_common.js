function logmsg(msg){
	common.getLogger("elane_common").info("========" + msg + "========");
}

var tokenUtil = Java.type("logwire.web.util.TokenUtil");
var StringBuffer = Java.type("java.lang.StringBuffer");
var Collections = Java.type("java.util.Collections");
var Hashing = Java.type("com.google.common.hash.Hashing");
var Charsets = Java.type("com.google.common.base.Charsets");

/**
 * 通用方法-返回StringBuffer对象
 */
common.getStringBuffer = function(){
	return new StringBuffer();
}

/**
 * 通用方法-反转数组
 * @param {*} arrayList 原数组
 * @author joey.shen 20230310
 */
common.arrayListReverse = function(arrayList){
	Collections.reverse(arrayList);
}
/**
 * 获取亿海蓝token接口
 * 优先从数据库获取当天的token，没有时接口调用获取token并保存
 * @param {*} type token类型
 * @author joey.shen 20230213
 */
common.getElaneToken = function($, type){
	var today = common.today();
	var elaneToken = null;
	var elaneTokens = $.queryService.select("elane_token").eq("token_date", today).eq("elane_interface_type", type).findAll();
	if(elaneTokens.length){
		elaneToken = elaneTokens[0].token;
	}else{
		var data = common.hashMap();
		var authName = $.queryService.select("preference").eq("key", "elane.tenant-name").find().value;
		var key = $.queryService.select("preference").eq("key", "elane." + type + ".token-key").find().value;
		var authInfo = tokenUtil.getElaneAuthInfo(authName, key, "yyyyMMddHH0000");// 调用token工具类获取加密信息
		data.put("authName", authName);
		data.put("authInfo", authInfo);

		var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "elane_" + type + "_token", data);

		returnToken = JSON.parse(returnToken);
		var tokenMap = common.hashMap();
		if(returnToken.state == "1"){//调用成功
			tokenMap.put("token", returnToken.token);
			tokenMap.put("elane_interface_type", type);
			tokenMap.put("token_date", today);
			$.queryService.insert("elane_token", tokenMap);
			elaneToken = tokenMap.token;
		}
	}
	logmsg("the elaneToken is " + common.toJson(elaneToken));
	return elaneToken;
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
 * @author joey.shen 20230222
 */
common.elaneOutputInterfaceLog = function($, bodyText, result, successState, interfaceCode, interfaceName, productType){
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

	$.queryService.insert("interface_log", interfaceLogMap);
}

/**
 * 亿海蓝输入型接口日志保存
 * @param {*} $
 * @param {*} bodyText 报文信息
 * @param {*} result 返回信息
 * @param {*} interfaceCode 接口代码
 * @param {*} interfaceName 接口名称
 * @param {*} logname 插入哪张接口日志表
 * @author joey.shen 20230222
 */
common.elaneInputInterfaceLog = function($, resposeText, response, interfaceCode, interfaceName,logname){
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
    if (logname=="3"){
		$.queryService.insert("interface_log3", interfaceLogMap);
	}else  if(logname=="4"){
		$.queryService.insert("interface_log4", interfaceLogMap);
	}else{
		$.queryService.insert("interface_log", interfaceLogMap);
	}
}

/**
 * 订舱委托推送亿海蓝
 * @param {*} data 传入的订单数据
 * @author joey.shen 20230223
 */
// TODO 接口供应商尚未开发完成
common.elaneBookingCommission = function($, data){
	/**
	 * TODO 逻辑细节
	 * 1.数据封装
	 * 2.协议调用
	 * 3.信息返回
	 */

}

/**
 * 基础订单订阅后同步更新
 * @param {*} $
 * @param {*} oceanSubscribes
 * @author joey.shen 20230224
 */
common.orderBaseInsertShipSchedule = function($, oceanSubscribes){
	oceanSubscribes.forEach(function(row){
		var shipSchedule = common.hashMap();
		var map = common.hashMap();
		// 船公司xid,起运港，目的港均有值
		if(row.shipping_company_id && row.port_of_departure_name && row.port_of_destination_name){
			// 2023-03-20 gaoyang 增加返回值-船期id，用于存入基础订单上
			// var count = $.queryService.select("ship_schedule").eq("shipping_company_id", row.shipping_company_id).eq("port_of_departure_name", row.port_of_departure_name).eq("port_of_destination_name", row.port_of_destination_name).count();
			var sql = "select id from tri_ship_schedule where shipping_company_id = '"+ row.shipping_company_id +"' and port_of_departure_name = '"+ row.port_of_departure_name +"' and port_of_destination_name = '"+ row.port_of_destination_name +"'";
			var list = $.queryService.jdbcTemplate.queryForList(sql);
			// if(count == 0){
			if(list.size() <= 0){
				shipSchedule.put("shipping_company_id", row.shipping_company_id);
				shipSchedule.put("port_of_departure_name", row.port_of_departure_name);
				shipSchedule.put("port_of_destination_name", row.port_of_destination_name);
				shipSchedule.put("scac", row.SCAC);
				shipSchedule.put("port_of_departure_code", row.POLCode);
				shipSchedule.put("port_of_destination_code", row.PODCode);
				shipSchedule.put("whether_subscribed", "1");
				shipSchedule.put("subscription_date", row.subscription_date);
				map.put("header", shipSchedule)
				$.queryService.insert("ship_schedule_query", map);
				row.put("ship_schedule_id",map.header.id);
			}else {
				row.put("ship_schedule_id",list[0].id);
			}
		}
	})
	return oceanSubscribes;
}


/**
 * 生成电子围栏签名
 * 对传入参数中的内容进行排序后以key=value&的形式拼接并加上盐
 * 例子：key1=value1&key2=value2&salt
 * 使用md5对拼接结果进行加密
 * @param {*} param 参数对象
 * @param {*} salt 盐
 * @author joey.shen 20230302
 */
common.createFenceSign = function(param, salt){
	var paramStr = "";
	var paramStrBuffer = common.getStringBuffer();
	var paramList = common.arrayList();

	// 通过数组实现参数的排序和拼接
	param.forEach(function(key){
		paramList.add(key);
	})
	Collections.sort(paramList);
	paramList.forEach(function(p){
		paramStrBuffer.append(p + "=" + param.get(p) + "&" );
	})

	paramStrBuffer.append(salt);
	paramStr = paramStrBuffer.toString();
	return Hashing.md5().hashString(paramStr, Charsets.UTF_8).toString();
}

/**
 * 获取亿海蓝门店详情
 * @author joey.shen 20230303
 */
common.getElaneLocationInfo = function($, data){
	var fenceMap = common.hashMap();

	var appId = $.queryService.select("preference").eq("key", "elane.fence.app-id").find().value;
	var appSecret = $.queryService.select("preference").eq("key", "elane.fence.app-secret").find().value;

	fenceMap.put("appId", appId)
	fenceMap.put("fenceNo", data.attribute14);
	var sign = common.createFenceSign(fenceMap, appSecret)// 生成电子围栏签名

	fenceMap.put("sign", sign);
	var result = $.getSpringBean("AdapterProtocolService").output(null, "elane_location_info", fenceMap);
	result = JSON.parse(result);
	if(result.status == "0" ){
		var fenceLabel = $.getSpringBean("choiceService").getLabel("elaneFenceStatus", "2");
		data.put("attribute15", fenceLabel);
		data.put("radius", result.data.radius);
		data.put("shape", result.data.shape);
		data.put("path", result.data.path);
		data.put("elane_lat", result.data.lat);
		data.put("elane_lng", result.data.lng);
		data.put("description", result.data.pointPlaceDetail);
		$.queryService.update("location", data);
	}
}

/**
 * 亿海蓝海运运输节点返回的基础订单转换为运单
 * @param {*} findShipments 运单
 * @param {*} traceDetails 传过来的节点数组
 * @author joey.shen 20230309
 */
common.orderBase2Shipment = function($, findShipments, row){
	var retShipment = common.arrayList();
	// var orderBaseGid = row.RequestId;
	// var containerNo = row.ContainerNo;
	// var findShipments = $.queryService.select("shipment").eq("order_base_gid", orderBaseGid).eq("attribute13", containerNo).findAll();
	logmsg("the fence shipment is "+common.toJson(findShipments));
	//遍历运单
	findShipments.forEach(function(findShipment){
		var shipmentMap = common.hashMap();
		shipmentMap.put("shipment_gid", findShipment.shipment_gid);
		shipmentMap.put("current_node", findShipment.current_node);
		shipmentMap.put("attribute9", findShipment.attribute9);
		shipmentMap.put("attribute10", findShipment.attribute10);
		shipmentMap.put("attribute11", findShipment.attribute11);
		shipmentMap.put("attribute13", findShipment.attribute13);
		shipmentMap.put("attribute14", findShipment.attribute14);
		shipmentMap.put("user_defined1_icon_gid", findShipment.user_defined1_icon_gid);
		shipmentMap.put("order_base_gid", findShipment.order_base_gid);
		shipmentMap.put("attribute_number4", findShipment.attribute_number4);
		//查询该运单明细的起始目的地亿海蓝编码
		var sp_line_list=$.queryService.select("shipment_lineQuery").eq("shipment_gid",findShipment.shipment_gid).findAll("sour__attribute14","dest__attribute14","dest__attribute7","sour__attribute7")
		//运单的节点
		var traceDetails=common.arrayList()
		//不更新运单节点状态的节点明细
		var insert_event_list=common.arrayList()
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
		row.TraceDetails.forEach(function(elaneOceanNode){
			var logwireNode=common.hashMap()
			logwireNode.put("container_status",elaneOceanNode.ContainerStatus);
			logwireNode.put("elane_event_code",elaneOceanNode.EventCode);
			logwireNode.put("event_type",elaneOceanNode.EventType);
			logwireNode.put("location_code",elaneOceanNode.LocationCode);
			logwireNode.put("location_name",elaneOceanNode.LocationName);
			logwireNode.put("time_type",elaneOceanNode.TimeType);
			logwireNode.put("event_status",elaneOceanNode.EventStatus);
			if(elaneOceanNode.EventCode == "OG"){
				if(elaneOceanNode.ContainerStatus == "E"){//空箱出场
					if (findShipment.attribute_number4=="2" && elaneOceanNode.TimeType=="A"){
						logwireNode.put("bl_event_code", "empty_equipment_dispatched");//运单的已提空箱节点
					}
					logwireNode.put("container_no", row.ContainerNo);
					logwireNode.put("empty_container_address", elaneOceanNode.LocationName);
					logwireNode.put("estimated_pickup_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}else{
					//重箱出场
					if ((findShipment.attribute_number4=="3" || findShipment.attribute_number4=="1") && elaneOceanNode.TimeType=="A"){
						logwireNode.put("bl_event_code", "out_gate");  //已提重箱
					}
					logwireNode.put("destination_pickup_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}
			}else if(elaneOceanNode.EventCode == "TA"){
				if(elaneOceanNode.ContainerStatus == "E"){
					//判断是否到达始发地
					sp_line_list.forEach(function (spl) {
						if (elaneOceanNode.LocationCode==spl.sour__attribute14 && (findShipment.attribute_number4=='1' || findShipment.attribute_number4=='2')){
							logwireNode.put("bl_event_code", "truck_arrive");//拖车到达对应已到厂节点
							logwireNode.put("actual_arrival_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
						}
					})
				}else{
					//判断是否为到达目的地,到达目的地为进港(到目的地)节点
					sp_line_list.forEach(function (spl) {
						if (elaneOceanNode.LocationCode==spl.dest__attribute7){
							logwireNode.put("bl_event_code", "truck_entry");//进港(到目的地)节点
							logwireNode.put("actual_dest_port_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
						}
					})
				}
			}else if(elaneOceanNode.EventCode == "TD"){
				if(elaneOceanNode.ContainerStatus == "F"){
					//判断是否离开始发地,表示对应仓库已发货节点
					sp_line_list.forEach(function (spl) {
						if (elaneOceanNode.LocationCode==spl.sour__attribute14 && findShipment.attribute_number4!='3'){
							logwireNode.put("bl_event_code", "truck_departure");//拖车离开对应仓库已发货
							logwireNode.put("actual_delivery_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
						}
					})
				}
			}else if(elaneOceanNode.EventCode == "IG"){
				var ship_event_item=common.hashMap()
				if(elaneOceanNode.ContainerStatus == "E"){ //空箱回场对应已还箱节点
					if (elaneOceanNode.TimeType=="A" && (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1')){
						logwireNode.put("bl_event_code", "empty_committed");
					}
					ship_event_item.put("bl_event_code","empty_committed")
					logwireNode.put("back_empty_box_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}else{
					if (elaneOceanNode.TimeType=="A"){
						logwireNode.put("bl_event_code", "truck_entry");//重箱回场对应进港(到目的地)节点
					}
					ship_event_item.put("bl_event_code","truck_entry")
					logwireNode.put("actual_dest_port_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}
				if (elaneOceanNode.TimeType!="A"){
					ship_event_item.put("shipment_gid",findShipment.shipment_gid)
					ship_event_item.put("event_date",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
					ship_event_item.put("business_type",findShipment.attribute_number4)
					ship_event_item.put("time_type",elaneOceanNode.TimeType)
					ship_event_item.put("event_status",elaneOceanNode.EventStatus)
					ship_event_item.put("data_source","follow_interface")
					ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
					ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
					ship_event_item.put("event_type",elaneOceanNode.EventType);
					ship_event_item.put("location_code",elaneOceanNode.LocationCode);
					ship_event_item.put("location_name",elaneOceanNode.LocationName);
					ship_event_item.put("identify","TRINA.EDI");
					insert_event_list.add(ship_event_item)
				}

			}else if(elaneOceanNode.EventCode == "AE"){//装船
				if (elaneOceanNode.EventStatus=="POL" && elaneOceanNode.TimeType=="A"){
						//起始港实际时间
						if (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1'){
							logwireNode.put("bl_event_code", "loaded_on_vessel");//装船完成节点
						}
						logwireNode.put("actual_shipment_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}else{
					var ship_event_item=common.hashMap()
					ship_event_item.put("shipment_gid",findShipment.shipment_gid)
					ship_event_item.put("bl_event_code","loaded_on_vessel")
					ship_event_item.put("event_date",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
					ship_event_item.put("business_type",findShipment.attribute_number4)
					ship_event_item.put("time_type",elaneOceanNode.TimeType)
					ship_event_item.put("event_status",elaneOceanNode.EventStatus)
					ship_event_item.put("data_source","follow_interface")
					ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
					ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
					ship_event_item.put("event_type",elaneOceanNode.EventType);
					ship_event_item.put("location_code",elaneOceanNode.LocationCode);
					ship_event_item.put("location_name",elaneOceanNode.LocationName);
					ship_event_item.put("identify","TRINA.EDI");
					insert_event_list.add(ship_event_item)
				}
			}else if(elaneOceanNode.EventCode == "VD"){
				if (elaneOceanNode.EventStatus=="POL" && elaneOceanNode.TimeType=="A"){
						//离开起始港
						if (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1'){
							logwireNode.put("bl_event_code", "vessel_departure");//即运单的开船节点
						}
						logwireNode.put("actual_sail_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}else{
					var ship_event_item=common.hashMap()
					ship_event_item.put("shipment_gid",findShipment.shipment_gid)
					ship_event_item.put("bl_event_code","vessel_departure")
					ship_event_item.put("event_date",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
					ship_event_item.put("business_type",findShipment.attribute_number4)
					ship_event_item.put("time_type",elaneOceanNode.TimeType)
					ship_event_item.put("event_status",elaneOceanNode.EventStatus)
					ship_event_item.put("data_source","follow_interface")
					ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
					ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
					ship_event_item.put("event_type",elaneOceanNode.EventType);
					ship_event_item.put("location_code",elaneOceanNode.LocationCode);
					ship_event_item.put("location_name",elaneOceanNode.LocationName);
					ship_event_item.put("identify","TRINA.EDI");
					if (elaneOceanNode.TimeType=="E"){
						var mul_list=$.queryService.select("order_base").eq("order_base_gid",findShipment.order_base_gid).findAll("multimodal_transport")
						if (mul_list.length && mul_list[0].multimodal_transport=='barge'){
								//多式联运为驳船
								if (elaneOceanNode.LocationCode==findShipment.sour__attribute7 && (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1')){
									//港口国际代码和起运港一致,更新驳船etd
									ship_event_item.put("f_etd",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
									common.update_sp_and_ob($,findShipment.order_base_gid,findShipment.shipment_gid,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"attribute_date6","f_etd",null)
								}else if(elaneOceanNode.LocationCode==findShipment.port__attribute7 && (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1')){
									//港口国际代码和中转港一致,更新母船etd
									ship_event_item.put("etd",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
									common.update_sp_and_ob($,findShipment.order_base_gid,findShipment.shipment_gid,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"m_etd","etd","attribute_date4")
								}
						}else{
								//不为驳船
								if (elaneOceanNode.LocationCode==findShipment.sour__attribute7 && (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1')){
									//港口国际代码和起运港一致,更新etd
									ship_event_item.put("etd",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
									common.update_sp_and_ob($,findShipment.order_base_gid,findShipment.shipment_gid,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"m_etd","etd","attribute_date4")
								}
						}

					}
					insert_event_list.add(ship_event_item)
				}
			}else if(elaneOceanNode.EventCode == "VA"){
				if (elaneOceanNode.EventStatus=="POD" && elaneOceanNode.TimeType=="A"){
						//实际到达目的港,这里表示可以更新运单
						if (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1'){
							logwireNode.put("bl_event_code", "vessel_arrival"); //到达目的港
						}
						logwireNode.put("actual_arrive_port_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}else{
					var ship_event_item=common.hashMap()
					ship_event_item.put("shipment_gid",findShipment.shipment_gid)
					ship_event_item.put("bl_event_code","vessel_arrival")
					ship_event_item.put("event_date",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
					ship_event_item.put("business_type",findShipment.attribute_number4)
					ship_event_item.put("time_type",elaneOceanNode.TimeType)
					ship_event_item.put("event_status",elaneOceanNode.EventStatus)
					ship_event_item.put("data_source","follow_interface")
					ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
					ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
					ship_event_item.put("event_type",elaneOceanNode.EventType);
					ship_event_item.put("location_code",elaneOceanNode.LocationCode);
					ship_event_item.put("location_name",elaneOceanNode.LocationName);
					ship_event_item.put("identify","TRINA.EDI");
					if(elaneOceanNode.TimeType=="E"){
						if (elaneOceanNode.LocationCode==findShipment.port__attribute7 && (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1')){
							//港口国际代码和中转港一致,更新驳船eta
							ship_event_item.put("f_eta",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
							common.update_sp_and_ob($,findShipment.order_base_gid,findShipment.shipment_gid,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"f_eta","f_eta",null)
						}else if(elaneOceanNode.LocationCode==findShipment.dest__attribute7 && (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1')){
							//港口国际代码和目的港一致,更新母船eta
							ship_event_item.put("eta",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
							common.update_sp_and_ob($,findShipment.order_base_gid,findShipment.shipment_gid,common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"),"attribute_date8","eta",null)
						}
					}
					insert_event_list.add(ship_event_item)
				}
			}else if(elaneOceanNode.EventCode == "CT"){
				if (findShipment.attribute_number4=='3' || findShipment.attribute_number4=='1'){
					//时间类型和节点代码判断为清关完成节点
					logwireNode.put("bl_event_code", "customs_clearance"); //清关完成节点
					logwireNode.put("actual_clearance_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
				}
			}else{
				var ship_event_item=common.hashMap()
				ship_event_item.put("shipment_gid",findShipment.shipment_gid)
				ship_event_item.put("bl_event_code",elaneOceanNode.EventCode)
				ship_event_item.put("event_date",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
				ship_event_item.put("business_type",findShipment.attribute_number4)
				ship_event_item.put("time_type",elaneOceanNode.TimeType)
				ship_event_item.put("event_status",elaneOceanNode.EventStatus)
				ship_event_item.put("data_source","follow_interface")
				ship_event_item.put("container_status",elaneOceanNode.ContainerStatus);
				ship_event_item.put("elane_event_code",elaneOceanNode.EventCode);
				ship_event_item.put("event_type",elaneOceanNode.EventType);
				ship_event_item.put("location_code",elaneOceanNode.LocationCode);
				ship_event_item.put("location_name",elaneOceanNode.LocationName);
				ship_event_item.put("identify","TRINA.EDI");
				insert_event_list.add(ship_event_item)
			}
			if (!common.isNullOrEmpty(logwireNode.bl_event_code)){
				traceDetails.add(logwireNode)
			}
		})
		logmsg("=======插入运单节点明细但不更新节点状态的数据"+common.toJson(insert_event_list))
		if (insert_event_list.length){
			$.queryService.batchInsert("ship_event",insert_event_list)
		}
		logmsg("=======节点列表为"+common.toJson(traceDetails))
		shipmentMap.put("traceDetails", traceDetails);
		if (traceDetails.length){
			//有需要更新运单的节点运单才返回
			retShipment.add(shipmentMap);
		}
	})
	return retShipment;
}

/**
 * 亿海蓝公路节点转成logwire节点
 * @param {*} elaneOceanNode 亿海蓝公路节点
 * @param {*} current_node 运单当前节点
 * @author lwl 2023-3-20
 */
common.elaneRoadToLogwireNode = function($,elaneOceanNode, shipment){
	var logwireNode = common.hashMap();
	logwireNode.put("match_flag", "0");
	logwireNode.put("container_status",elaneOceanNode.ContainerStatus);
	logwireNode.put("elane_event_code",elaneOceanNode.EventCode);
	logwireNode.put("event_type",elaneOceanNode.EventType);
	logwireNode.put("location_code",elaneOceanNode.Location.LocationCode);
	logwireNode.put("location_name",elaneOceanNode.Location.LocationName);
	logwireNode.put("time_type",elaneOceanNode.TimeType);
	logwireNode.put("event_status",elaneOceanNode.EventStatus);
	if(elaneOceanNode.EventCode == "TA"){
		if (elaneOceanNode.EventStatus=='POL'){
			//到达始发地
			if (shipment.current_node!="truck_arrive"){
				logwireNode.put("bl_event_code","truck_arrive")
				logwireNode.put("actual_arrival_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
			}
		}else if(elaneOceanNode.EventStatus=='POD'){
			//到达目的地
			if (shipment.current_node!="truck_entry"){
				logwireNode.put("bl_event_code","truck_entry")
				logwireNode.put("actual_dest_port_time", common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"));
			}
		}
	}else if(elaneOceanNode.EventCode == "TD"){
		if (elaneOceanNode.EventStatus=='POL'){
			//离开起始地
			var shipment_line=$.queryService.select("shipment_lineQuery").eq("pol_code",elaneOceanNode.Location.LocationCode).eq("shipment_gid",shipment.shipment_gid).findAll("id")
			if (shipment_line.length>0){
				//更新离开起始地标识
				shipment_line.forEach(function (sl) {
					sl.pol_td="1"
				})
				$.queryService.batchUpdate("shipment_line",shipment_line,"pol_td")
				var pol_td_list=$.queryService.select("shipment_line").eq("shipment_gid",shipment.shipment_gid).findAll("pol_td")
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
						logwireNode.put("actual_delivery_time",common.parseDateTime(elaneOceanNode.EventTime, "yyyy-MM-dd HH:mm"))
					}
				}
			}
		}else if(elaneOceanNode.EventStatus=='POD'){
			//离开目的地,不处理
		}
	}
	return logwireNode;
}


/**
 * 更新运单以及对应基础订单、运输订单的方法
 * @param {*} shipment_gid 运单号
 * @param {*} EventTime 节点时间
 * @param {*} sp_para 要更新运单的参数
 * @param {*} ob_para 要更新基础订单的参数
 * @param {*} or_para 要更新运输订单的参数
 * @author lwl 2023-3-22
 */
common.update_sp_and_ob = function($,order_base_gid,shipment_gid,EventTime,sp_para,ob_para,or_para){
	//1.更新运单的sp_para字段值
	if(sp_para!=null){
		if (sp_para=="attribute_date8"){
			$.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid)
				.set(sp_para,EventTime)
				.set("attribute_date8_ori",EventTime).update()
		}else{
			$.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid)
				.set(sp_para,EventTime).update()
		}
	}
	//var order_base_gid_list=$.queryService.select("shipment").eq("shipment_gid",shipment_gid).findAll("order_base_gid")
	//2.是否有对应的基础订单,有的话也更新对应的字段
	if (!common.isNullOrEmpty(order_base_gid)){
		//var order_base_gid=order_base_gid_list[0].order_base_gid
        if (ob_para=='etd'){
			var shipments=$.queryService.select("shipment").eq("order_base_gid",order_base_gid).in("attribute_number4","1,3").findAll("m_etd")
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
				var obs=$.queryService.select("order_base").eq("order_base_gid",order_base_gid).findAll()
				logmsg("=======更新前的预计开船时间为"+obs[0].etd)
				var change_message=''
				logmsg("=======要更新的预计开船时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
				if (common.isNullOrEmpty(obs[0].etd) || (common.formatDateTime(obs[0].etd, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())){
					change_message="预计开船时间由"+(common.isNullOrEmpty(obs[0].etd)?"空":common.formatDateTime(obs[0].etd, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
					$.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid)
						.set(ob_para,EventTime).update()
					var shipping_date_log_map=common.hashMap()
					shipping_date_log_map.put("order_base_gid",order_base_gid)
					shipping_date_log_map.put("data_source","elane")
					shipping_date_log_map.put("bl_no",obs[0].bl_no)
					shipping_date_log_map.put("booking_no",obs[0].booking_no)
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
					$.queryService.insert("shipping_date_log",shipping_date_log_map)
					//更新预计开船时间,需要重新推送cms报关同步接口
					logmsg("要更新基础订单的预计开船时间了,基础订单号为"+order_base_gid)
					var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
					var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
					var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
				}
			}
		}else if(ob_para=='f_etd'){
			var shipments=$.queryService.select("shipment").eq("order_base_gid",order_base_gid).in("attribute_number4","1,3").findAll("attribute_date6")
			var count=0
			shipments.forEach(function (shipment) {
				if (!common.isNullOrEmpty(shipment.attribute_date6)){
					count++
				}
			})
			if (count==shipments.length){
				//表示该基础订单下运单都有预计开船时间,这时候更新基础订单的预计开船时间
				//判断预计开船时间是否修改再看是不是要更新
				var obs=$.queryService.select("order_base").eq("order_base_gid",order_base_gid).findAll()
				logmsg("=======更新前的驳船预计开船时间为"+obs[0].f_etd)
				var change_message=''
				logmsg("=======要更新的驳船预计开船时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
				if ((common.isNullOrEmpty(obs[0].f_etd) || (common.formatDateTime(obs[0].f_etd, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())) && obs[0].multimodal_transport=='barge'){
					change_message="驳船预计开船时间由"+(common.isNullOrEmpty(obs[0].f_etd)?"空":common.formatDateTime(obs[0].f_etd, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
					$.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid)
						.set(ob_para,EventTime).update()
					var shipping_date_log_map=common.hashMap()
					shipping_date_log_map.put("order_base_gid",order_base_gid)
					shipping_date_log_map.put("data_source","elane")
					shipping_date_log_map.put("bl_no",obs[0].bl_no)
					shipping_date_log_map.put("booking_no",obs[0].booking_no)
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
					$.queryService.insert("shipping_date_log",shipping_date_log_map)
					//更新驳船预计开船时间,需要重新推送cms报关同步接口
					logmsg("要更新基础订单的驳船预计开船时间了,基础订单号为"+order_base_gid)
					var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
					var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
					var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
				}
			}
		}else if(ob_para=='eta'){
			var shipments=$.queryService.select("shipment").eq("order_base_gid",order_base_gid).in("attribute_number4","1,3").findAll("attribute_date8")
			var count=0
			shipments.forEach(function (shipment) {
				if (!common.isNullOrEmpty(shipment.attribute_date8)){
					count++
				}
			})
			logmsg("===========count为"+count)
			logmsg("===========运单数量为"+shipments.length)
			if (count==shipments.length){
				//表示该基础订单下运单都有预计开船时间,这时候更新基础订单的预计开船时间
				//判断预计开船时间是否修改再看是不是要更新
				var obs=$.queryService.select("order_base").eq("order_base_gid",order_base_gid).findAll()
				logmsg("=======要更新的预计到港时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
				var change_message=''
				if (common.isNullOrEmpty(obs[0].eta) || (common.formatDateTime(obs[0].eta, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())){
					change_message="预计到港时间由"+(common.isNullOrEmpty(obs[0].eta)?"空":common.formatDateTime(obs[0].eta, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
					$.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid)
						.set(ob_para,EventTime).update()
					var shipping_date_log_map=common.hashMap()
					shipping_date_log_map.put("order_base_gid",order_base_gid)
					shipping_date_log_map.put("data_source","elane")
					shipping_date_log_map.put("bl_no",obs[0].bl_no)
					shipping_date_log_map.put("booking_no",obs[0].booking_no)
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
					$.queryService.insert("shipping_date_log",shipping_date_log_map)
					//更新预计开船时间,需要重新推送cms报关同步接口
					logmsg("==========更新记录为"+change_message)
					logmsg("要更新基础订单的预计到港时间了,基础订单号为"+order_base_gid)
					var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
					var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
					var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
				}
			}
		}else if(ob_para=='f_eta'){
			var shipments=$.queryService.select("shipment").eq("order_base_gid",order_base_gid).in("attribute_number4","1,3").findAll("f_eta")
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
				var obs=$.queryService.select("order_base").eq("order_base_gid",order_base_gid).findAll()
				logmsg("=======要更新的驳船预计到港时间为"+common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())
				var change_message=''
				if ((common.isNullOrEmpty(obs[0].f_eta) || (common.formatDateTime(obs[0].f_eta, 'yyyy-MM-dd').toString()!=common.formatDateTime(EventTime, 'yyyy-MM-dd').toString())) && obs[0].multimodal_transport=='barge'){
					change_message="驳船预计到港时间由"+(common.isNullOrEmpty(obs[0].f_eta)?"空":common.formatDateTime(obs[0].f_eta, 'yyyy-MM-dd'))+'更新为'+common.formatDateTime(EventTime, 'yyyy-MM-dd')
					$.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid)
						.set(ob_para,EventTime).update()
					var shipping_date_log_map=common.hashMap()
					shipping_date_log_map.put("order_base_gid",order_base_gid)
					shipping_date_log_map.put("data_source","elane")
					shipping_date_log_map.put("bl_no",obs[0].bl_no)
					shipping_date_log_map.put("booking_no",obs[0].booking_no)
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
					$.queryService.insert("shipping_date_log",shipping_date_log_map)
					//更新预计开船时间,需要重新推送cms报关同步接口
					logmsg("==========更新记录为"+change_message)
					logmsg("要更新基础订单的驳船预计到港时间了,基础订单号为"+order_base_gid)
					var ob_list= $.queryService.select("order_base_query").eq("order_base_gid",order_base_gid).findAll()
					var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
					var result=adapterProtocolService.outputs(null, "blInformationSync", ob_list);
				}
			}
		}else {
			$.queryService.createUpdate("order_base").eq("order_base_gid",order_base_gid)
				.set(ob_para,EventTime).update()
		}
		//如果存在运输订单,更新运输订单的预计开船时间
		//var order_release_list=$.queryService.select("order_release").eq("ob_gid",order_base_gid).findAll("ob_gid","order_release_gid")
		//3.是否有对应的运输订单有的话则更新运输订单的对应字段
		if (or_para!=null){
			//更新运输订单
			/*var update_order_release_list=common.arrayList()
			var or_update_map = common.hashMap();
			order_release_list.forEach(function (order) {
				or_update_map.put("order_release_gid",order.order_release_gid);
				or_update_map.put(or_para,EventTime);
				update_order_release_list.add(or_update_map)
			})
			$.queryService.batchUpdate("order_release", update_order_release_list,or_para)*/
			$.queryService.createUpdate("order_release").eq("ob_gid",order_base_gid)
				.set(or_para,EventTime)
				.update()
		}
	}

}


/**
 * 获取亿海蓝地图token接口
 * 优先从数据库获取当天的token，没有时接口调用获取token并保存
 * @param {*} type token类型
 * @author lwl 20230420
 */
common.getElaneMapToken = function($, type){
	var today = common.today();
	var elaneToken = null;
	var elaneTokens = $.queryService.select("elane_token").eq("token_date", today).eq("elane_interface_type", type).findAll();
	logmsg("=======elaneTokens"+common.toJson(elaneTokens))
	if(elaneTokens.length){
		elaneToken = elaneTokens[0].token;
	}else{
		var data = common.hashMap();
		var openid = $.queryService.select("preference").eq("key", "elane.fence.map-openId").find().value;
		var appId = $.queryService.select("preference").eq("key", "elane.fence.app-id").find().value;
		var appSecret = $.queryService.select("preference").eq("key", "elane.fence.app-secret").find().value;
		var fenceMap=common.hashMap(
             "appId",appId,
			 "openId",openid
		)
		var sign = common.createFenceSign(fenceMap, appSecret)// 生成电子围栏签名
		data.put("appId", appId);
		data.put("openId", openid);
		data.put("sign", sign);
		logmsg("=========调用参数为"+common.toJson(data))
		var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "elane_" + type + "_token", data);
		returnToken = JSON.parse(returnToken);
		logmsg("=========返回结果为"+common.toJson(returnToken))
		var tokenMap = common.hashMap();
		if(returnToken.status == "0"){//调用成功
			tokenMap.put("token", returnToken.data);
			tokenMap.put("elane_interface_type", type);
			tokenMap.put("token_date", today);
			$.queryService.insert("elane_token", tokenMap);
			elaneToken = tokenMap.token;
		}
	}
	logmsg("the elaneMapToken is " + common.toJson(elaneToken));
	return elaneToken;
}