function logmsg(msg) {
	common.getLogger("***trina_gps.js***").info(msg);
}

var ArrayList = Java.type("java.util.ArrayList")
var HashMap = Java.type("java.util.HashMap")
var GPSDataSet = Java.type("logwire.web.service.location.entity.GPSDataSet")
var GPSDevice = Java.type("logwire.web.service.location.entity.GPSDevice")
var GPSData = Java.type("logwire.web.service.location.entity.GPSData")
httpHandlers.insertTrinaGpsData = function($, httpRequest, httpResponse) {
	logmsg("========insertTrinaGpsData=======")

  //1、接收body
  var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
  logmsg("=========bodyJson1==========" + bodyJson)
  bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
  logmsg("=========bodyJson2==========" + bodyJson)
  var json_list = common.fromJson(bodyJson)
  logmsg("=========json_list1==========" + json_list)

  //创建返回数据对象
  var ResponseData = Java.type("logwire.web.service.ResponseData");
  var responseData = new ResponseData();
  //构造日志map
  var interface_log_map = common.hashMap()

	common.setGpsFromElane($, json_list);
}

common.setGpsFromElane = function($, json_list){
	var list = common.arrayList();
  json_list.forEach(function(item){
    // item = JSON.parse(item)
    logmsg("=========item==========" + item)
    var requestId = _isNullOrEmpty(item.RequestId) ? item.requestId : item.RequestId	//请求⼀票业务的唯⼀标识
    var queryId = _isNullOrEmpty(item.QueryId) ? item.queryId : item.QueryId	//订阅时亿海蓝返回的唯⼀标志

		var plateNumber = item.PlateNumber	//陆运车牌号
    var pOLCode = item.POLCode
    var pODCode = item.PODCode

    var transEquipID = item.transEquipID	//海运-船名
    var loadingOrder = item.loadingOrder	//海运-跟踪单号
    logmsg("=========requestId==========" + requestId)
    logmsg("=========queryId==========" + queryId)
    logmsg("=========plateNumber==========" + plateNumber)
    logmsg("=========pOLCode==========" + pOLCode)
    logmsg("=========pODCode==========" + pODCode)
    logmsg("=========transEquipID==========" + transEquipID)
    logmsg("=========loadingOrder==========" + loadingOrder)

    var gpsDataSet = new GPSDataSet()

    // gps设备信息
    var gpsDevice = new  GPSDevice();
		var licensePlateNo = _isNullOrEmpty(loadingOrder) ? plateNumber : loadingOrder;
    // 如果是 `GPS` 设备，那么就是设备ID，如果是手机用户，那么就是该登录用户的 `extId`
		gpsDevice.deviceId = (requestId.toString().indexOf('OB20')<0) ? requestId.toString().replace('TRINA.','') : (queryId+licensePlateNo);
		gpsDevice.queryId = queryId;
		gpsDevice.licensePlateNo = licensePlateNo;
    // gpsDevice.requestId = requestId;
    // gpsDevice.queryId = queryId;
    // `GPS` 数据来源类型，由项目自己定义。
		// gpsDevice.deviceType = "elane";
		gpsDevice.deviceType = (requestId.toString().indexOf('OB20')<0) ? queryId : (requestId.toString().replace('TRINA.',''));	//存储订阅唯一标识

    var gpsDataList = new ArrayList()

    gpsDataSet.gpsDevice = gpsDevice
    gpsDataSet.gpsDataList = gpsDataList

    var points = item.Points
    logmsg("=========points==========" + points)
		var time_map = common.hashMap();	//去重同一时间点数据，仅保留一条
    for (var i = 0; i < points.length; i++) {
      var gpsData = new GPSData();
      var timestamp = _isNullOrEmpty(points[i].Timestamp) ? (_isNullOrEmpty(points[i].timestamp) ? '' : points[i].timestamp) : points[i].Timestamp.toString().replace(' ','+').replace('T',' ');
			if (!time_map.get(timestamp)) {
				time_map.put(timestamp,1);
			}else {
				continue;
			}
			var lon = _isNullOrEmpty(points[i].Lon) ? points[i].lon : points[i].Lon;
			var lat = _isNullOrEmpty(points[i].Lat) ? points[i].lat : points[i].Lat;
			var speed = _isNullOrEmpty(points[i].Speed) ? points[i].speed : points[i].Speed;
			var direction = _isNullOrEmpty(points[i].Direction) ? points[i].direction : points[i].Direction;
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
      gpsData.timestamp = _isNullOrEmpty(timestamp) ? 0 : parseInt(new Date(timestamp).getTime());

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
			additionalInfo.put("vesselDatasource" , (_isNullOrEmpty(vesselDatasource) ? 0 : parseFloat(vesselDatasource)));
			additionalInfo.put("delete" , ((_isNullOrEmpty(delete_str) || delete_str!='Y') ? 0 : 1));
			additionalInfo.put("simulationDataFlag" , ((_isNullOrEmpty(simulationDataFlag) || simulationDataFlag!='Y') ? 0 : 1));
			// additionalInfo.put("GPS_ID" , (_isNullOrEmpty(GPS_ID) ? 0 : GPS_ID));
			logmsg("=========additionalInfo==========" + additionalInfo)
      gpsData.additionalInfo = additionalInfo;

      gpsDataSet.gpsDataList.add(gpsData)
    }
    list.add(gpsDataSet)
  })
  logmsg("list================" + list);
  //循环保存数
	for (var index = 0, size = list.size(); index < size; index++) {
	//   print("存入clickhouse=="+common.toJson(list.get(index)))
	  $.gpsService.saveGPSDataSet(list.get(index))
	//    print("存入clickhouse=="+common.toJson(list))
  }
}

// 根据单号(基础订单号、运单号、提单号？)获取轨迹地图
actions.getTrackDetail = function($, namspace, request, response){
	var queryService = $.queryService;
	var aux = request.body.aux;
	var rows = aux.rows;
	var currentRow = aux.currentRow;
	var auxData = common.hashMap();
	if (!_isNullOrEmpty(currentRow)) {
		auxData = currentRow;
	}else {
		if (rows.length <= 0) {
			logmsg("=======111=======");
			throw '出错，请刷新后重试'
		}else {
			auxData = rows[0];
		}
	}
	logmsg("auxData==============" + auxData);
	var GPSSelectColumn = Java.type("logwire.web.service.location.query.GPSSelectColumn")
	var GPSQuery = Java.type("logwire.web.service.location.query.GPSQuery")
	var time_sql = "select to_char(sysdate,'yyyy-mm-dd hh24:mi:ss') as now_time from dual"
	var time_list =  $.queryService.getJdbcTemplate().queryForList(time_sql);

	var query_id = auxData.query_id
	var order_base_xid = auxData.order_base_xid
	var shipment_xid = auxData.shipment_xid
	var bl_no = auxData.bl_no
	var booking_no = auxData.booking_no
	var attribute_date2 = auxData.attribute_date2
	var attribute_date4 = auxData.attribute_date4
	var shipment_xid = auxData.shipment_xid
	var plate = auxData.plate
	var containor = auxData.containor
	var id = auxData.id
	var order_type = auxData.order_type
	var licensePlateNo = auxData.licensePlateNo

	// 1、根据传参构造GPS查询条件
	var deviceIdLoc = '';
	var deviceIdSea1 = '';
	var deviceIdSea2 = '';
	if (_isNullOrEmpty(id)) {
		logmsg("=======222=======");
		throw '出错，请刷新后重试'
	}
	// if (id.indexOf('OB') == 0) {
	// 	// 基础订单
	// 	deviceIdLoc =	query_id + plate
	// 	deviceIdSea1 = query_id + bl_no
	// 	deviceIdSea2 = query_id + booking_no
	// }else if (id.indexOf('S') == 0) {
	// 	// 运单
	// 	deviceIdLoc =	query_id + plate
	// }else {
	// 	// 提单
	// 	throw '输入的单号有误'
	// }
	if (_isNullOrEmpty(order_type)) {
		logmsg("=======333=======");
		throw '出错，请刷新后重试'
	}else if (order_type.toString().indexOf('海外') >= 0) {
		// 国际订单
		deviceIdLoc =	query_id + plate
		deviceIdSea1 = query_id + bl_no
		deviceIdSea2 = query_id + booking_no
	}else if (order_type.toString().indexOf('国内') >= 0) {
		// 国内订单
		// deviceIdLoc =	query_id + plate
		deviceIdLoc =	shipment_xid
	}else {
		logmsg("=======444=======");
		throw '出错，请刷新后重试'
	}

	var start_date = _isNullOrEmpty(attribute_date2) ? attribute_date4 : attribute_date2;
	var point_count = 1;
	if (!_isNullOrEmpty(start_date)) {
		point_count = Math.ceil((new Date().getTime() - new Date(start_date).getTime())/(1000*60*60*24*5))
	}
	logmsg("=========point_count============" + point_count);

	// 2、获取陆运GPS数据
	var loc_points_data_list = common.arrayList();
	if (deviceIdLoc != '') {
		logmsg("======deviceIdLoc=======" + deviceIdLoc)
		for (var k = 0; k < point_count; k++) {
			var SimpleDateFormat = Java.type("java.text.SimpleDateFormat");
			var sdf = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");

			var start_time = sdf.parse(time_list[0].now_time).getTime() - 1000*60*60*24*5*(k+1);
			var end_time = sdf.parse(time_list[0].now_time).getTime() - 1000*60*60*24*5*k;
			logmsg("=========start_time============" + start_time);
			logmsg("=========end_time============" + end_time);

			var selectColumnFlag = GPSSelectColumn.newBuilder()
			.selectLatLon()
			.selectSpeed()
			.build();
			// var deviceId =
			var query = GPSQuery.newBuilder()
			// 这里使用的是 deviceId
			.deviceId(deviceIdLoc)
			// 开始时间
			.startTime(start_time)
			// 结束时间
			.endTime(end_time)
			// 查询那些列，比如说 经纬度，速度，电量等
			.selectColumnFlag(selectColumnFlag)
			.build();
			var locPointMessageList = $.gpsService.queryGPSList(query);
			if (locPointMessageList.length > 0) {
				for (var m = 0; m < locPointMessageList.length; m++) {
					logmsg("======m=======" + m)
					logmsg("======locPointMessageList.get(m).gpsDataList.length=======" + locPointMessageList.get(m).gpsDataList.length)
					loc_points_data_list.addAll(locPointMessageList.get(m).gpsDataList);
				}
			}
		}
	}
	// 3、获取海运GPS数据
	var sea_points_data_list = common.arrayList();
	if (deviceIdSea1 != '' || deviceIdSea2 != '') {
		logmsg("======deviceIdSea1=======" + deviceIdSea1)
		logmsg("======deviceIdSea2=======" + deviceIdSea2)
		var sea_points_data_list1 = common.arrayList();
		var sea_points_data_list2 = common.arrayList();
		if (deviceIdSea1 != '') {
			for (var k = 0; k < point_count; k++) {
				var SimpleDateFormat = Java.type("java.text.SimpleDateFormat");
				var sdf = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");

				var start_time = sdf.parse(time_list[0].now_time).getTime() - 1000*60*60*24*5*(k+1);
				var end_time = sdf.parse(time_list[0].now_time).getTime() - 1000*60*60*24*5*k;
				logmsg("=========start_time============" + start_time);
				logmsg("=========end_time============" + end_time);

				var selectColumnFlag = GPSSelectColumn.newBuilder()
				.selectLatLon()
				.selectSpeed()
				.build();
				// var deviceId =
				var query = GPSQuery.newBuilder()
				// 这里使用的是 deviceId
				.deviceId(deviceIdSea1)
				// 开始时间
				.startTime(start_time)
				// 结束时间
				.endTime(end_time)
				// 查询那些列，比如说 经纬度，速度，电量等
				.selectColumnFlag(selectColumnFlag)
				.build();
				var seaPointMessageList1 = $.gpsService.queryGPSList(query);
				if (seaPointMessageList1.length > 0) {
					for (var m = 0; m < seaPointMessageList1.length; m++) {
						logmsg("======m=======" + m)
						logmsg("======seaPointMessageList1.get(m).gpsDataList.length=======" + seaPointMessageList1.get(m).gpsDataList.length)
						sea_points_data_list1.addAll(seaPointMessageList1.get(m).gpsDataList);
					}
				}
			}
		}
		if (sea_points_data_list1.length <= 0 && deviceIdSea2 != '') {
			for (var k = 0; k < point_count; k++) {
				var SimpleDateFormat = Java.type("java.text.SimpleDateFormat");
				var sdf = new SimpleDateFormat("yyyy-MM-dd HH:mm:ss");

				var start_time = sdf.parse(time_list[0].now_time).getTime() - 1000*60*60*24*5*(k+1);
				var end_time = sdf.parse(time_list[0].now_time).getTime() - 1000*60*60*24*5*k;
				logmsg("=========start_time============" + start_time);
				logmsg("=========end_time============" + end_time);

				var selectColumnFlag = GPSSelectColumn.newBuilder()
				.selectLatLon()
				.selectSpeed()
				.build();
				// var deviceId =
				var query = GPSQuery.newBuilder()
				// 这里使用的是 deviceId
				.deviceId(deviceIdSea2)
				// 开始时间
				.startTime(start_time)
				// 结束时间
				.endTime(end_time)
				// 查询那些列，比如说 经纬度，速度，电量等
				.selectColumnFlag(selectColumnFlag)
				.build();
				var seaPointMessageList2 = $.gpsService.queryGPSList(query);
				if (seaPointMessageList2.length > 0) {
					for (var m = 0; m < seaPointMessageList2.length; m++) {
						logmsg("======m=======" + m)
						logmsg("======seaPointMessageList2.get(m).gpsDataList.length=======" + seaPointMessageList2.get(m).gpsDataList.length)
						sea_points_data_list2.addAll(seaPointMessageList2.get(m).gpsDataList);
					}
				}
			}
			if (sea_points_data_list2.length > 0) {
				sea_points_data_list.addAll(sea_points_data_list2);
			}
		}else {
			sea_points_data_list.addAll(sea_points_data_list1);
		}
	}

	// 4、构造页面展示数据
	if (loc_points_data_list.length <= 0 && sea_points_data_list.length <= 0) {
		throw '未查询到有效的GPS数据'
	}
	// var checkPointMap = common.hashMap();	//GPS数据去重
	var checkLocPointMap = common.hashMap();	//陆运GPS数据去重
	var checkSeaPointMap = common.hashMap();	//海运GPS数据去重
	var locPoints = common.arrayList();
	var seaPoints = common.arrayList();
	for (var j = 0; j < loc_points_data_list.length; j++) {
		if (!checkLocPointMap[loc_points_data_list.get(j).timestamp]) {
			checkLocPointMap[loc_points_data_list.get(j).timestamp] = 1;
		}else {
			continue;
		}
		// if (!checkPointMap[loc_points_data_list.get(j).latitude + loc_points_data_list.get(j).longitude]) {
		// 	checkPointMap[loc_points_data_list.get(j).latitude + loc_points_data_list.get(j).longitude] = 1;
		// }else {
		// 	continue;
		// }

		var locMapPoint = common.hashMap();
		// locMapPoint.put("LICENSE_PLATE_NO",loc_points_data_list.get(j).license_plate_no)
		locMapPoint.put("LICENSE_PLATE_NO",plate)
		locMapPoint.put("LATITUDE",loc_points_data_list.get(j).latitude)
		locMapPoint.put("LONGITUDE",loc_points_data_list.get(j).longitude)
		locMapPoint.put("SPEED",loc_points_data_list.get(j).speed)
		locMapPoint.put("TIMESTAMP_VAL",loc_points_data_list.get(j).timestamp)
		locMapPoint.put("TYPE","LOC")
		locPoints.add(locMapPoint);
	}
	logmsg("======locPoints.length===11====" + locPoints.length)
	sort(locPoints);
	logmsg("======locPoints.length===22====" + locPoints.length)

	for (var j = 0; j < sea_points_data_list.length; j++) {
		if (!checkSeaPointMap[sea_points_data_list.get(j).timestamp]) {
			checkSeaPointMap[sea_points_data_list.get(j).timestamp] = 1;
		}else {
			continue;
		}
		// if (!checkPointMap[sea_points_data_list.get(j).latitude + sea_points_data_list.get(j).longitude]) {
		// 	checkPointMap[sea_points_data_list.get(j).latitude + sea_points_data_list.get(j).longitude] = 1;
		// }else {
		// 	continue;
		// }

		var seaMapPoint = common.hashMap();
		// seaMapPoint.put("LICENSE_PLATE_NO",sea_points_data_list.get(j).license_plate_no)
		seaMapPoint.put("LICENSE_PLATE_NO",containor)
		seaMapPoint.put("LATITUDE",sea_points_data_list.get(j).latitude)
		seaMapPoint.put("LONGITUDE",sea_points_data_list.get(j).longitude)
		seaMapPoint.put("SPEED",sea_points_data_list.get(j).speed)
		seaMapPoint.put("TIMESTAMP_VAL",sea_points_data_list.get(j).timestamp)
		seaMapPoint.put("TYPE","SEA")
		seaPoints.add(seaMapPoint);
	}
	logmsg("======seaPoints.length===11====" + seaPoints.length)
	sort(seaPoints);
	logmsg("======seaPoints.length===22====" + seaPoints.length)
	var dataList = common.arrayList();
	dataList.addAll(locPoints);
	dataList.addAll(seaPoints);

	response.data = {
			 name: "car_gps_trajectory",
			 value: {
				 rows: dataList
			 }
	 };
	response.code = 'dataset_set';
}
actions.getTrackDetail.action = 'getTrackDetail'
actions.getTrackDetail.namespace = '*'

// 鸡尾酒排序算法
function sort(arr) {
    var length = arr.length;
    // 记录右侧最后一次交换位置
    var lastRightExchangeIndex = 0;
    // 记录左侧最后一次交换位置
    var lastLeftExchangeIndex = 0;
    // 无序数列的右边界，每次比较只需要比到这里为止
    var rightSortBorder = length - 1;
    // 无序数列的左边界，每次比较只需要比到这里为止
    var leftSortBorder = 0;

    for (var i = 0; i < length / 2; i++) {
        var isSorted = true;
        for (var j = i; j < rightSortBorder; j++) {
            if (arr[j].TIMESTAMP_VAL > arr[j + 1].TIMESTAMP_VAL) {
                // [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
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
            if (arr[j - 1].TIMESTAMP_VAL > arr[j].TIMESTAMP_VAL) {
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


//
actions.getTrackContainorDetail = function($,namespace, request, response) {
	var queryService = $.queryService;
	var id = request.body.aux.id;

	// 1、根据单号查询数据
	if (_isNullOrEmpty(id)) {
		throw '请输入单号后查询'
	}
	logmsg("===========id============" + id);
	var dataList = common.arrayList();
	if (id.indexOf('OB20') == 0) {
		// 基础订单
		var sql = "select ob.query_id,ob.order_base_xid,ob.order_type as order_type,ob.bl_no,ob.booking_no,ship.attribute11,ship.attribute13 as containor,MIN(ship.attribute_date2) as attribute_date2,MIN(ship.attribute_date4) as attribute_date4 from tri_order_base ob left join shipment ship on ship.order_base_gid = ob.order_base_gid where ob.order_base_xid = '"+ id +"' group by ob.query_id,ob.order_base_xid,ob.order_type,ob.bl_no,ob.booking_no,ship.attribute11,ship.attribute13";
		logmsg("=========sql============1=======" + sql);
		dataList = $.queryService.jdbcTemplate.queryForList(sql);
		if (dataList.length > 0) {
			if (!_isNullOrEmpty(dataList[0].order_type) && dataList[0].order_type.toString().indexOf('国内')>=0) {
				// 国内订单，需查询运单信息
				var sql2 = "select ship.query_id,ship.parcel_zone as order_type,ship.attribute11,ship.attribute1 as bl_no,ship.attribute12 as booking_no,ship.attribute13 as containor,MIN(ship.attribute_date2) as attribute_date2,MIN(ship.attribute_date4) as attribute_date4 from shipment ship where ship.order_base_gid = 'TRINA."+ id +"' and ship.attribute11 is not null group by ship.query_id,ship.parcel_zone,ship.attribute11,ship.attribute1,ship.attribute12,ship.attribute13";
				logmsg("=========sql2============12======" + sql2);
				dataList = $.queryService.jdbcTemplate.queryForList(sql2);
			}
		}
	}else if (id.indexOf('S') == 0) {
		// 运单
		var sql = "select ship.query_id,ship.shipment_xid,ship.parcel_zone as order_type,ship.attribute11,ship.attribute1 as bl_no,ship.attribute12 as booking_no,ship.attribute13 as containor,MIN(ship.attribute_date2) as attribute_date2,MIN(ship.attribute_date4) as attribute_date4 from shipment ship where ship.shipment_xid = '"+ id +"' and ship.attribute11 is not null group by ship.query_id,ship.shipment_xid,ship.parcel_zone,ship.attribute11,ship.attribute1,ship.attribute12,ship.attribute13";
		logmsg("=========sql============2=======" + sql);
		dataList = $.queryService.jdbcTemplate.queryForList(sql);
		if (dataList.length > 0) {
			if (!_isNullOrEmpty(dataList[0].order_type) && dataList[0].order_type.toString().indexOf('海外')>=0) {
				var sql2 = "select ob.query_id,ob.order_base_xid,ob.order_type as order_type,ob.bl_no,ob.booking_no,ship.attribute11,ship.attribute13 as containor,MIN(ship.attribute_date2) as attribute_date2,MIN(ship.attribute_date4) as attribute_date4 from tri_order_base ob left join shipment ship on ship.order_base_gid = ob.order_base_gid where ob.order_base_gid = '"+ dataList[0].order_base_gid +"' group by ob.query_id,ob.order_base_xid,ob.order_type,ob.bl_no,ob.booking_no,ship.attribute11,ship.attribute13";
				logmsg("=========sql2============22=======" + sql2);
				dataList = $.queryService.jdbcTemplate.queryForList(sql2);
			}
		}
	}else {
		// 提单
		var sql = "select ob.query_id,ob.order_base_xid,ob.order_type as order_type,ob.bl_no,ob.booking_no,ship.attribute11,ship.attribute13 as containor,MIN(ship.attribute_date2) as attribute_date2,MIN(ship.attribute_date4) as attribute_date4 from tri_order_base ob left join shipment ship on ship.order_base_gid = ob.order_base_gid where (ob.bl_no = '"+ id +"' or ob.booking_no = '"+ id +"') group by ob.query_id,ob.order_base_xid,ob.order_type,ob.bl_no,ob.booking_no,ship.attribute11,ship.attribute13";
		logmsg("=========sql============3=======" + sql);
		dataList = $.queryService.jdbcTemplate.queryForList(sql);
		if (dataList.length > 0) {
			if (!_isNullOrEmpty(dataList[0].order_type) && dataList[0].order_type.toString().indexOf('国内')>=0) {
				// 国内订单，需查询运单信息
				var sql2 = "select ship.query_id,ship.shipment_xid,ship.parcel_zone as order_type,ship.attribute11,ship.attribute1 as bl_no,ship.attribute12 as booking_no,ship.attribute13 as containor,MIN(ship.attribute_date2) as attribute_date2,MIN(ship.attribute_date4) as attribute_date4 from shipment ship where ship.order_base_gid = 'TRINA."+ dataList[0].order_base_xid +"' and ship.attribute11 is not null group by ship.query_id,ship.shipment_xid,ship.parcel_zone,ship.attribute11,ship.attribute1,ship.attribute12,ship.attribute13";
				logmsg("=========sql2============32======" + sql2);
				dataList = $.queryService.jdbcTemplate.queryForList(sql2);
			}
		}else {
			//没有基础订单数据，直接查询运单
			var sql3 = "select ship.query_id,ship.shipment_xid,ship.parcel_zone as order_type,ship.attribute11,ship.attribute1 as bl_no,ship.attribute12 as booking_no,ship.attribute13 as containor,MIN(ship.attribute_date2) as attribute_date2,MIN(ship.attribute_date4) as attribute_date4 from shipment ship where ship.attribute12 = '"+ id +"' and ship.attribute11 is not null group by ship.query_id,ship.shipment_xid,ship.parcel_zone,ship.attribute11,ship.attribute1,ship.attribute12,ship.attribute13"
			logmsg("=========sql3============32======" + sql3);
			dataList = $.queryService.jdbcTemplate.queryForList(sql3);
		}
	}
	logmsg("=========dataList============" + dataList);

	if (dataList.length <= 0) {
		throw '未查询到数据，请检查输入的单号'
	}
	logmsg("=========dataList=====2=======" + dataList);

	//构造panel的空数组数据
  var datas = common.arrayList();
	for (var i = 0; i < dataList.length; i++) {
		var map = common.hashMap()
		map.put("query_id",dataList[i].query_id)
		map.put("order_base_xid",dataList[i].order_base_xid)
		map.put("shipment_xid",dataList[i].shipment_xid)
		map.put("bl_no",dataList[i].bl_no)
		map.put("booking_no",dataList[i].booking_no)
		map.put("attribute_date2",dataList[i].attribute_date2)
		map.put("attribute_date4",dataList[i].attribute_date4)
		map.put("shipment_xid",dataList[i].shipment_xid)
		map.put("plate",dataList[i].attribute11)
		map.put("containor",dataList[i].containor)
		map.put("order_type",dataList[i].order_type)
		if (_isNullOrEmpty(dataList[i].order_type)) {
			throw '出错，所查询的订单类型为空，请刷新后重试'
		}else if (dataList[i].order_type.toString().indexOf('海外') >= 0) {
			map.put("licensePlateNo",dataList[i].containor)
		}else if (dataList[i].order_type.toString().indexOf('国内') >= 0) {
			map.put("licensePlateNo",dataList[i].attribute11)
		}
		map.put("id",id)
		datas.add(map)
	}
	logmsg("=========datas===========" + datas);

	response.data = {
			 name: "testData",
			 value: {
				 rows: datas
			 }
	 };
	response.code = 'dataset_set';
}
