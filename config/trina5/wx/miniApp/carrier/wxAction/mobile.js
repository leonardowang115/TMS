var Base64 = Java.type("java.util.Base64");
var String = Java.type("java.lang.String");

function logmsg(msg) {
	common.getLogger("**********driver_mobile.js**********").info(msg);
}

//获取openid
mobileActions.getOpenidByCode = function ($, request, response) {
    print("getOpenidByCode");
    var data = request.body.aux;
    var code = data.code;
    print("code:"+code);
    var resultData = common.getWxUnionidAndOpenid($,code);
    print("getOpenidByCode-openid:"+resultData.openid);

    response.data = resultData.openid;
    response.message = 'success'
}

//微信小程序退出登录
mobileActions.removeOpenidByUsername = function ($, request, response) {
	logmsg("=========removeOpenidByUsername========");
    var data = request.body.aux;
		var wx_openid = $.openId;//获取openId
    //通过openid获取当前司机
		var userData = $.queryService.select('md_driver_query').eq('wx_openid', wx_openid).find();
		if (!userData) {
			userData = $.queryService.select('user').eq('wx_openid', wx_openid).find();
			userData.put("wx_openid", "");
	    $.queryService.update("user", userData, "wx_openid");
		}else {
			userData.put("wx_openid", "");
	    $.queryService.update("md_driver_query", userData, "wx_openid");
		}
}

//运单查询列表
mobileActions.getShipList = function ($, request, response) {
	logmsg("=========getShipList========");
    var data = request.body.aux;
    var cateId = data.cateId;
    var inputValue = data.inputValue
    var user = $.getUser().getTenant();
    logmsg("=========cateId========" + cateId);
    logmsg("=========inputValue========" + inputValue);
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);
    //通过openid获取当前司机
    var driver = $.queryService.select('rg_wx_driver').eq('wx_open_id', wx_open_id).find();
    logmsg("=========driver========" + driver);

		var is_action_ship_list = common.arrayList();
		if (cateId == '30' || cateId == 30) {
			//未完成运单查询
			var list_sql1 = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
			"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
			// "ship.latest_exw_time,"+
			"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
			// "ship.insert_date,"+
			"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
			// "ship.actual_extract_time,"+
			"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
			// "ship.shipment_date,"+
			"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
			// "ship.actual_arrival_time,"+
			"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
			// "ship.sign_time,"+
			"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
			"ch.label as shipment_status_label,"+
			"0 as is_action_label,"+
			"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' where ship.driver1 = '"+ driver.id +"' and ship.is_action <> true and ship.sort_num is not null and ship.shipment_status < '70' and ship.shipment_status >= '20' "
			// var list = $.queryService.select("shipment").eq("driver1",driver.id).ne("is_action",true).isNotNull("sort_num").lt("shipment_status", "70").ge("shipment_status", "20").orderBy("sort_num","ASC").findAll();
			if (inputValue && inputValue != '') {
				list_sql1 = list_sql1 + " and ship.shipment_no = '"+ inputValue +"'"
			}
			list_sql1 = list_sql1 + " order by ship.sort_num asc"
			var list = $.queryService.jdbcTemplate.queryForList(list_sql1);
			if(list.size() <= 0){
				var list_sql2 = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
				"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
				"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
				"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
				"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
				"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
				"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
				"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
				"ch.label as shipment_status_label,"+
				"0 as is_action_label,"+
				"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' where ship.driver2 = '"+ driver.id +"' and ship.is_action <> true and ship.sort_num is not null and ship.shipment_status < '70' and ship.shipment_status >= '20' "
				// list = $.queryService.select("shipment").eq("driver2",driver.id).ne("is_action",true).isNotNull("sort_num").lt("shipment_status", "70").ge("shipment_status", "20").orderBy("sort_num","ASC").findAll();
				if (inputValue && inputValue != '') {
					list_sql2 = list_sql2 + " and ship.shipment_no = '"+ inputValue +"'"
				}
				list_sql2 = list_sql2 + " order by ship.sort_num asc"
				var list = $.queryService.jdbcTemplate.queryForList(list_sql2);
			}
			logmsg("=========list========" + list);

			//获取当前执行运单
			var is_action_ship_sql = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
			"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
			"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
			"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
			"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
			"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
			"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
			"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
			"ch.label as shipment_status_label,"+
			"1 as is_action_label,"+
			"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' where ship.driver1 = '"+ driver.id +"' and ship.is_action = true and ship.sort_num is not null and ship.shipment_status < '70' and ship.shipment_status >= '20'"
			// is_action_ship_list = $.queryService.select("shipment").eq("driver1",driver.id).eq("is_action",true).isNotNull("sort_num").lt("shipment_status", "70").ge("shipment_status", "20").findAll()
			is_action_ship_list = $.queryService.jdbcTemplate.queryForList(is_action_ship_sql)
			if (is_action_ship_list.size() <= 0) {
				var is_action_ship_sql = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
				"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
				"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
				"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
				"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
				"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
				"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
				"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
				"ch.label as shipment_status_label,"+
				"1 as is_action_label,"+
				"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' where ship.driver2 = '"+ driver.id +"' and ship.is_action = true and ship.sort_num is not null and ship.shipment_status < '70' and ship.shipment_status >= '20'"
				is_action_ship_list = $.queryService.jdbcTemplate.queryForList(is_action_ship_sql)
			}

			logmsg("=========is_action_ship_list1========" + is_action_ship_list);
			is_action_ship_list.addAll(list)
			logmsg("=========is_action_ship_list2========" + is_action_ship_list);
		}else if (cateId == '40' || cateId == 40) {
			//已完成运单查询
			var is_action_ship_sql = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
			"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
			"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
			"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
			"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
			"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
			"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
			"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
			"ch.label as shipment_status_label,"+
			"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' where ship.driver1 = '"+ driver.id +"' and ship.shipment_status >= '70' and ship.insert_date > current_date - 60"
			if (inputValue && inputValue != '') {
				is_action_ship_sql = is_action_ship_sql + " and ship.shipment_no = '"+ inputValue +"'"
			}
			is_action_ship_sql = is_action_ship_sql + " order by ship.sign_time desc"
			is_action_ship_list = $.queryService.jdbcTemplate.queryForList(is_action_ship_sql)
			if(is_action_ship_list.size() <= 0){
				var is_action_ship_sql = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
				"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
				"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
				"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
				"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
				"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
				"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
				"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
				"ch.label as shipment_status_label,"+
				"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' where ship.driver2 = '"+ driver.id +"' and ship.shipment_status >= '70' and ship.insert_date > current_date - 60"
				if (inputValue && inputValue != '') {
					is_action_ship_sql = is_action_ship_sql + " and ship.shipment_no = '"+ inputValue +"'"
				}
				is_action_ship_sql = is_action_ship_sql + " order by ship.sign_time desc"
				is_action_ship_list = $.queryService.jdbcTemplate.queryForList(is_action_ship_sql)
			}
		}

    var map = common.hashMap();
    map.put("list",is_action_ship_list);
		response.data = map;
		response.message = 'success'
}
//获取运单详情
mobileActions.getShipDetail = function ($, request, response) {
    logmsg("=========getShipDetail========");
		var data = request.body.aux;
		var id = data.id;
    logmsg("=========id========" + id);
    //获取运输计划信息
		var user = $.getUser().getTenant();
		var header_sql = getHeadByIdSql(user,id)
		var header_list = $.queryService.jdbcTemplate.queryForList(header_sql)
		var header = header_list[0];
    // var header = $.queryService.select("shipment").eq("id",id).find();
		var items_sql = getItemByHeadSql(user,id);
		var items = $.queryService.jdbcTemplate.queryForList(items_sql)
    // var items = $.queryService.select("order_movement_line").eq("shipment",id).findAll();

    var dateMap = common.hashMap();
    dateMap.put("header",header);
    dateMap.put("items",items);

    response.data = dateMap;
		response.message = 'success'
}

//到厂查询
mobileActions.getExtFactory = function ($, request, response) {
	logmsg("=========getExtFactory========");
    var data = request.body.aux;
    var wx_open_id = $.openId;//获取openId
		var user = $.getUser().getTenant();
    logmsg("=========wx_open_id========" + wx_open_id);
    //通过openid获取当前司机
    var driver = $.queryService.select('rg_wx_driver').eq('wx_open_id', wx_open_id).find();
    logmsg("=========driver========" + driver);

    //获取当前操作的唯一一个运单
		var user = $.getUser().getTenant();
		var shipments_sql = getHeadByDriver1Sql(user,driver.id) + " and ship.shipment_status = '20' and is_action = true";
		var shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    if(shipments.size() <= 0){
			var shipments_sql = getHeadByDriver2Sql(user,driver.id) + " and ship.shipment_status = '20' and is_action = true";
			shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    }
    logmsg("=========shipments1========" + shipments);

    //测试数据
    // shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    // logmsg("=========shipments========" + shipments);

    var dateMap = common.hashMap();
	if(shipments.size() > 0){
    	dateMap.put("header",shipments[0]);
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '200';
		response.message = '操作成功';
		// response.message = 'success'
	}else{
    	dateMap.put("header","");
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '301';
		response.message = '暂无数据';
	}
}

//到厂运单详情查询
mobileActions.getExtFactoryDetail = function ($, request, response) {
	logmsg("=========getExtFactoryDetail========");
    var data = request.body.aux;
    var ship_id = data.ship_id;
    logmsg("=========ship_id========" + ship_id);
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);

    //1、根据获取到的运单id查询
		var user = $.getUser().getTenant();
		var header_sql = getHeadByIdSql(user,ship_id)
		var shipments = $.queryService.jdbcTemplate.queryForList(header_sql)
		//测试数据
    // var shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    logmsg("=========shipments========" + shipments);

    var items = $.queryService.select("order_movement_line").eq("shipment",shipments[0].id).findAll();

    var dateMap = common.hashMap();
    dateMap.put("header",shipments[0]);
    dateMap.put("items",items);

    response.data = dateMap;
	response.message = 'success'
}

//到厂提交
mobileActions.extFactorySubmit = function ($, request, response) {
	logmsg("=========extFactorySubmit========");
    var data = request.body.aux;
	var ship_id = data.id;
    var user = $.getUser().getTenant();
    //1、更新状态
    $.queryService.createUpdate("shipment").eq("id",ship_id).set("shipment_status","40").set("actual_extract_time",common.now()).update();
    //2、插入事件
    ship2Event($,ship_id,'40','');
    //3、返回成功信息
    response.messageType = 'success'
    response.code = '200';
    response.message = '操作成功';
}

//发运查询
mobileActions.getDepartFactory = function ($, request, response) {
	logmsg("=========getDepartFactory========");
    var data = request.body.aux;
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);
    //通过openid获取当前司机
    var driver = $.queryService.select('rg_wx_driver').eq('wx_open_id', wx_open_id).find();
    logmsg("=========driver========" + driver);

    //获取当前操作的唯一一个运单
		var user = $.getUser().getTenant();
		var shipments_sql = getHeadByDriver1Sql(user,driver.id) + " and ship.shipment_status = '40' and is_action = true";
		var shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    if(shipments.size() <= 0){
			var shipments_sql = getHeadByDriver2Sql(user,driver.id) + " and ship.shipment_status = '40' and is_action = true";
			shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    }
    logmsg("=========shipments1========" + shipments);

    //测试数据
    // shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    // logmsg("=========shipments========" + shipments);

    var dateMap = common.hashMap();
	if(shipments.size() > 0){
    	dateMap.put("header",shipments[0]);
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '200';
		response.message = '操作成功';
		// response.message = 'success'
	}else{
    	dateMap.put("header","");
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '301';
		response.message = '暂无数据';
	}
}

//发运运单详情查询
mobileActions.getDepartFactoryDetail = function ($, request, response) {
	logmsg("=========getDepartFactoryDetail========");
    var data = request.body.aux;
    var ship_id = data.ship_id;
    logmsg("=========ship_id========" + ship_id);
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);

    //1、根据获取到的运单id查询
    // var shipments = $.queryService.select("shipment").eq("id",ship_id).findAll();
		var user = $.getUser().getTenant();
		var header_sql = getHeadByIdSql(user,ship_id)
		var shipments = $.queryService.jdbcTemplate.queryForList(header_sql)
    //测试数据
    // var shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    logmsg("=========shipments========" + shipments);

    var items = $.queryService.select("order_movement_line").eq("shipment",shipments[0].id).findAll();

    var dateMap = common.hashMap();
    dateMap.put("header",shipments[0]);
    dateMap.put("items",items);

    response.data = dateMap;
	response.message = 'success'
}

//发运提交
mobileActions.departFactorySubmit = function ($, request, response) {
	logmsg("=========departFactorySubmit========");
    var data = request.body.aux;
	var ship_id = data.id;
    var user = $.getUser().getTenant();
    //1、更新状态
    $.queryService.createUpdate("shipment").eq("id",ship_id).set("shipment_status","50").set("shipment_date",common.now()).update();
    //2、插入事件
    ship2Event($,ship_id,'50','');
    //3、返回成功信息
    response.messageType = 'success'
    response.code = '200';
    response.message = '操作成功';
}

//抵运查询
mobileActions.getActualArrival = function ($, request, response) {
	logmsg("=========getActualArrival========");
    var data = request.body.aux;
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);
    //通过openid获取当前司机
    var driver = $.queryService.select('rg_wx_driver').eq('wx_open_id', wx_open_id).find();
    logmsg("=========driver========" + driver);

    //获取当前操作的唯一一个运单
		var user = $.getUser().getTenant();
		var shipments_sql = getHeadByDriver1Sql(user,driver.id) + " and ship.shipment_status = '50' and is_action = true";
		var shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    if(shipments.size() <= 0){
			var shipments_sql = getHeadByDriver2Sql(user,driver.id) + " and ship.shipment_status = '50' and is_action = true";
			shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    }
    logmsg("=========shipments1========" + shipments);

    //测试数据
    // shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    // logmsg("=========shipments========" + shipments);

    var dateMap = common.hashMap();
	if(shipments.size() > 0){
    	dateMap.put("header",shipments[0]);
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '200';
		response.message = '操作成功';
		// response.message = 'success'
	}else{
    	dateMap.put("header","");
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '301';
		response.message = '暂无数据';
	}
}

//抵运运单详情查询
mobileActions.getActualArrivalDetail = function ($, request, response) {
	logmsg("=========getActualArrivalDetail========");
    var data = request.body.aux;
    var ship_id = data.ship_id;
    logmsg("=========ship_id========" + ship_id);
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);

    //1、根据获取到的运单id查询
    // var shipments = $.queryService.select("shipment").eq("id",ship_id).findAll();
		var user = $.getUser().getTenant();
		var header_sql = getHeadByIdSql(user,ship_id)
		var shipments = $.queryService.jdbcTemplate.queryForList(header_sql)
    //测试数据
    // var shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    logmsg("=========shipments========" + shipments);

    var items = $.queryService.select("order_movement_line").eq("shipment",shipments[0].id).findAll();

    var dateMap = common.hashMap();
    dateMap.put("header",shipments[0]);
    dateMap.put("items",items);

    response.data = dateMap;
	response.message = 'success'
}

//抵运提交
mobileActions.actualArrivalSubmit = function ($, request, response) {
	logmsg("=========actualArrivalSubmit========");
    var data = request.body.aux;
	var ship_id = data.id;
    var user = $.getUser().getTenant();
    //1、更新状态
    $.queryService.createUpdate("shipment").eq("id",ship_id).set("shipment_status","60").set("actual_arrival_time",common.now()).update();
    //2、插入事件
    ship2Event($,ship_id,'60','');
    //3、返回成功信息
    response.messageType = 'success'
    response.code = '200';
    response.message = '操作成功';
}

//签收查询
mobileActions.getActualSign = function ($, request, response) {
	logmsg("=========getActualSign========");
    var data = request.body.aux;
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);
    //通过openid获取当前司机
    var driver = $.queryService.select('rg_wx_driver').eq('wx_open_id', wx_open_id).find();
    logmsg("=========driver========" + driver);

    //获取当前操作的唯一一个运单
		var user = $.getUser().getTenant();
		var shipments_sql = getHeadByDriver1Sql(user,driver.id) + " and ship.shipment_status = '60' and is_action = true";
		var shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    if(shipments.size() <= 0){
			var shipments_sql = getHeadByDriver2Sql(user,driver.id) + " and ship.shipment_status = '60' and is_action = true";
			shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    }
    logmsg("=========shipments1========" + shipments);

    //测试数据
    // shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    // logmsg("=========shipments========" + shipments);

    var dateMap = common.hashMap();
	if(shipments.size() > 0){
    	dateMap.put("header",shipments[0]);
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '200';
		response.message = '操作成功';
		// response.message = 'success'
	}else{
    	dateMap.put("header","");
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '301';
		response.message = '暂无数据';
	}
}

//签收运单详情查询
mobileActions.getActualSignDetail = function ($, request, response) {
	logmsg("=========getActualSignDetail========");
    var data = request.body.aux;
    var ship_id = data.ship_id;
    logmsg("=========ship_id========" + ship_id);
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);

    //1、根据获取到的运单id查询
    // var shipments = $.queryService.select("shipment").eq("id",ship_id).findAll();
		var user = $.getUser().getTenant();
		var header_sql = getHeadByIdSql(user,ship_id)
		var shipments = $.queryService.jdbcTemplate.queryForList(header_sql)
    //测试数据
    // var shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    logmsg("=========shipments========" + shipments);

    var items = $.queryService.select("order_movement_line").eq("shipment",shipments[0].id).findAll();

    var dateMap = common.hashMap();
    dateMap.put("header",shipments[0]);
    dateMap.put("items",items);

    response.data = dateMap;
	response.message = 'success'
}


//运单签收提交
mobileActions.getActualSignSubmit = function ($, request, response) {
	logmsg("=========getActualSignSubmit========");
	var data = request.body.aux;
	var ship_id = data.ship_id;
	var load_weight = data.load_weight;
	var remark = data.remark;
	var upload_img = data.upload_img;
	var self_item = data.self_item;
	logmsg("=========self_item========" + self_item);
	var pic1 = upload_img.size()>0 ? upload_img[0].url + "=" + upload_img[0].url : "";
	var pic2 = upload_img.size()>1 ? upload_img[1].url + "=" + upload_img[1].url : "";
	var pic3 = upload_img.size()>2 ? upload_img[2].url + "=" + upload_img[2].url : "";
	var wx_open_id = $.openId;//获取openId
	logmsg("=========wx_open_id========" + wx_open_id);

	var sign_upload_file = '';	//签收磅单图片
	for (var k = 0; k < upload_img.size(); k++) {
		if (k == 0) {
			sign_upload_file = upload_img[k].url + "=" + upload_img[k].url;
		}else {
			sign_upload_file = sign_upload_file + '|' + upload_img[k].url + "=" + upload_img[k].url;
		}
	}


	//22-04-19 GAOYANG 校验签收状态
	var shipment_check_status = $.queryService.select("shipment").eq("id",ship_id).find();
	if(shipment_check_status){
		if(shipment_check_status.shipment_status == '70' || shipment_check_status.shipment_status == '80' || shipment_check_status.shipment_status == '90'){
			throw '请勿重复签收'
		}
	}
  var user = $.getUser().getTenant();
	var sign_weight = 0;
	var loss_weight = 0;
	for (var i = 0; i < self_item.length; i++) {
		sign_weight = sign_weight + parseFloat(self_item[i].sign_weight);

		var oml_map = $.queryService.select("order_movement_line").eq("id",self_item[i].id).find();
		var load_weight_tmp = 0
		if(oml_map.load_weight != '' && oml_map.load_weight !=null){
			load_weight_tmp = oml_map.load_weight
		}
		var oml_loss_weight = parseFloat(load_weight_tmp - self_item[i].sign_weight).toFixed(2);
		oml_map.put("sign_weight",self_item[i].sign_weight)
		oml_map.put("loss_weight",oml_loss_weight)
		$.queryService.update("order_movement_line", oml_map,"sign_weight","loss_weight");

		var or_map = $.queryService.select("order_release").eq("id",oml_map.order_release).find();

		var update_sql1 = "update "+ user +".order_base set sign_weight = sign_weight + "+ self_item[i].sign_weight +" where id = '"+ or_map.order_base +"'";
		$.queryService.jdbcTemplate.update(update_sql1)
		// $.queryService.createUpdate("order_movement_line").eq("id",self_item[i].id).set("sign_weight",self_item[i].sign_weight).update();
		//22-08-08 gaoyang 更新承运订单
		var update_sql3 = "update "+ user +".order_release set sign_weight = sign_weight + "+ self_item[i].sign_weight +" where id = '"+ or_map.id +"'"
		logmsg("=======update_sql3=====" + update_sql3)
		$.queryService.jdbcTemplate.update(update_sql3)

	}
  //1、更新状态
  loss_weight = load_weight - sign_weight;
	//1.1 22-03-25 gaoyang 增加是否正常损耗校验
		//I、查询参数配置，找到正常损耗范围
		var loss_memo_config_list = $.queryService.select("parameter_config").eq("code","natural_loss_range").findAll();
		//II、获取配置
		var loss_memo_config = 0.003;
		if (loss_memo_config_list.size() > 0) {
			loss_memo_config = loss_memo_config_list[0].value;
		}
		//III、校验
		var loss_memo_proportion = parseFloat(loss_weight/load_weight);
		var loss_memo = '';
		if (loss_memo_proportion > loss_memo_config || loss_memo_proportion < 0-loss_memo_config) {
			loss_memo = "否";
		}else {
			loss_memo = "是";
		}
  $.queryService.createUpdate("shipment").eq("id",ship_id).set("shipment_status","70").set("sign_weight",sign_weight).set("loss_weight",loss_weight).set("sign_time",common.now()).set("is_action",false).set("sort_num",null).set("sign_upload_file",sign_upload_file).set("loss_memo",loss_memo).update();
	var content = "签收重量为:" + sign_weight + "吨";
  //2、插入事件
  var ship_event_id = ship2Event($,ship_id,'70',content);
	$.queryService.createUpdate("shipment_event").eq("id",ship_event_id).set("pic1",pic1).set("pic2",pic2).set("pic3",pic3).update();

	//3、根据车牌判断启用的下一个运单
	var cu_ship = $.queryService.select("shipment").eq("id",ship_id).addSelectColumns("vehicle_no").find();
	var not_action_shipments = $.queryService.select("shipment").eq("is_action",false).eq("vehicle_no",cu_ship.vehicle_no).isNotNull("sort_num").orderBy("sort_num","ASC").findAll();
	for (var j = 0; j < not_action_shipments.length; j++) {
		var check_shipment =  $.queryService.select("shipment").eq("is_action",true).eq("driver1",not_action_shipments[j].driver1).findAll();
		if (check_shipment.size() <= 0) {
			//设置本单为当前执行
			$.queryService.createUpdate("shipment").set("is_action",true).eq("id",not_action_shipments[j].id).update();
			break;
		}
	}

	response.messageType = 'success'
	response.code = '200';
	response.message = '操作成功';
}

//异常上报查询
mobileActions.getAccident = function ($, request, response) {
	logmsg("=========getAccident========");
    var data = request.body.aux;
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);
    //通过openid获取当前司机
    var driver = $.queryService.select('rg_wx_driver').eq('wx_open_id', wx_open_id).find();
    logmsg("=========driver========" + driver);

    //获取当前操作的唯一一个运单
		var user = $.getUser().getTenant();
		var shipments_sql = getHeadByDriver1Sql(user,driver.id) + " and is_action = true";
		var shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    if(shipments.size() <= 0){
			var shipments_sql = getHeadByDriver2Sql(user,driver.id) + " and is_action = true";
			shipments = $.queryService.jdbcTemplate.queryForList(shipments_sql);
    }
    logmsg("=========shipments1========" + shipments);

    //测试数据
    // var shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    // logmsg("=========shipments========" + shipments);

    var dateMap = common.hashMap();
	if(shipments.size() > 0){
    	dateMap.put("header",shipments[0]);
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '200';
		response.message = '操作成功';
		// response.message = 'success'
	}else{
    	dateMap.put("header","");
    	response.data = dateMap;
		response.messageType = 'success'
		response.code = '301';
		response.message = '暂无数据';
	}
}

//异常上报运单详情查询
mobileActions.getAccidentDetail = function ($, request, response) {
	logmsg("=========getAccidentDetail========");
    var data = request.body.aux;
    var ship_id = data.ship_id;
    logmsg("=========ship_id========" + ship_id);
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);

    //1、根据获取到的运单id查询
    // var shipments = $.queryService.select("shipment").eq("id",ship_id).findAll();
		var user = $.getUser().getTenant();
		var header_sql = getHeadByIdSql(user,ship_id)
		var shipments = $.queryService.jdbcTemplate.queryForList(header_sql)
    //测试数据
    // var shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    logmsg("=========shipments========" + shipments);

    var items = $.queryService.select("order_movement_line").eq("shipment",shipments[0].id).findAll();

    var dateMap = common.hashMap();
    dateMap.put("header",shipments[0]);
    dateMap.put("items",items);

    response.data = dateMap;
	response.message = 'success'
}

//异常上报填写界面查询
mobileActions.getAccidentRegister = function ($, request, response) {
	logmsg("=========getAccidentDetail========");
    var data = request.body.aux;
    var ship_id = data.ship_id;
    logmsg("=========ship_id========" + ship_id);
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);

    //1、根据获取到的运单id查询
    // var shipments = $.queryService.select("shipment").eq("id",ship_id).findAll();
		var user = $.getUser().getTenant();
		var header_sql = getHeadByIdSql(user,ship_id)
		var shipments = $.queryService.jdbcTemplate.queryForList(header_sql)
    //测试数据
    // var shipments = $.queryService.select("shipment").eq("id","424397629762699264").findAll();
    logmsg("=========shipments========" + shipments);

    var items = $.queryService.select("order_movement_line").eq("shipment",shipments[0].id).findAll();

		var choices = $.queryService.select("choice").eq("category","abnormal_model").orderBy("value", "ASC").findAll();
		var abnormal_list = common.arrayList();
		for (var i = 0; i < choices.length; i++) {
			var map = common.hashMap();
			map.put("id",choices[i].value);
			map.put("abnormal_name",choices[i].label);
			abnormal_list.add(map);
		}

    var dateMap = common.hashMap();
    dateMap.put("header",shipments[0]);
    dateMap.put("items",items);
    dateMap.put("abnormal_list",abnormal_list);

    response.data = dateMap;
		response.message = 'success'
}

//异常上报填写界面提交
mobileActions.getAccidentRegisterSubmit = function ($, request, response) {
	logmsg("=========getAccidentDetail========");
    var data = request.body.aux;
		var ship_id = data.ship_id;
		var ship_status = data.ship_status;
		var abnormal_model = data.abnormal_model;
		var remark = data.remark;
		var upload_img = data.upload_img;
    var pic1 = upload_img.size()>0 ? upload_img[0].url + "=" + upload_img[0].url : "";
    var pic2 = upload_img.size()>1 ? upload_img[1].url + "=" + upload_img[1].url : "";
    var pic3 = upload_img.size()>2 ? upload_img[2].url + "=" + upload_img[2].url : "";
    var wx_open_id = $.openId;//获取openId
    logmsg("=========wx_open_id========" + wx_open_id);

		ship2AbnormalEvent($,ship_id,ship_status,abnormal_model,remark,pic1,pic2,pic3)


    response.messageType = 'success'
    response.code = '200';
    response.message = '操作成功';
}

//获取司机信息
mobileActions.getDriverOrServInfoById = function ($, request, response) {
	logmsg("=========getDriverOrServInfoById========");
    var data = request.body.aux;
		var wx_openid = $.openId;//获取openId
    //通过openid获取当前司机
		var userData = $.queryService.select('md_driver_query').eq('wx_openid', wx_openid).find();
		if (!userData) {
			userData = $.queryService.select('user').eq('wx_openid', wx_openid).find();
			userData.tel = common.isNullOrEmpty(userData.mobile) ? "" : userData.mobile;
			userData.name = common.isNullOrEmpty(userData.common_name) ? "" : userData.common_name;
		}
    response.data = userData;
    response.message = 'success'
}

function ship2Event($,ship_id,ship_status,content) {
    var event_map = common.hashMap();
		event_map.put("shipment",ship_id);
		event_map.put("event_type","10");
		event_map.put("shipment_status",ship_status);
		event_map.put("content",content);
    event_map.put("report_time",common.now());
    $.queryService.insert("shipment_event", event_map);
		return event_map.id;
}

function ship2AbnormalEvent($,ship_id,ship_status,abnormal_model,remark,pic1,pic2,pic3) {
    var event_map = common.hashMap();
		event_map.put("shipment",ship_id);
		event_map.put("event_type","20");
		event_map.put("shipment_status",ship_status);
		event_map.put("abnormal_model",abnormal_model);
		event_map.put("content",remark);
        event_map.put("pic1",pic1);
        event_map.put("pic2",pic2);
        event_map.put("pic3",pic3);
    event_map.put("report_time",common.now());
    $.queryService.insert("shipment_event", event_map);
}

function getHeadByIdSql(user,id) {
	var header_sql = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
	"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
	"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
	"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
	"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
	"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
	"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
	"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
	"ch.label as shipment_status_label,"+	//运单状态
	"coalesce(origin.road,'') as origin_detail_address,"+	//发货地详细地址
	"coalesce(origin.contact,'') as origin_contact,"+	//发货地联系人
	"coalesce(dest.road,'') as dest_collect_address,"+	//收货地详细地址
	"coalesce(dest.contact,'') as dest_contact,"+	//收货地联系人
	"coalesce(ship.ship_weight,0) as ship_weight,"+	//计划重量
	"coalesce(ship.load_weight,0) as load_weight,"+	//提货重量
	"coalesce(ship.sign_weight,0) as sign_weight,"+	//签收重量
	"coalesce(ship.loss_weight,0) as loss_weight,"+	//损耗重量
	"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' left join "+ user +".location origin on origin.id = ship.origin left join "+ user +".location dest on dest.id = ship.dest where ship.id = '"+ id +"'"
	return header_sql;
}

function getHeadByDriver1Sql(user,driver) {
	var header_sql = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
	"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
	"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
	"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
	"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
	"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
	"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
	"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
	"ch.label as shipment_status_label,"+	//运单状态
	"coalesce(origin.road,'') as origin_detail_address,"+	//发货地详细地址
	"coalesce(origin.contact,'') as origin_contact,"+	//发货地联系人
	"coalesce(dest.road,'') as dest_collect_address,"+	//收货地详细地址
	"coalesce(dest.contact,'') as dest_contact,"+	//收货地联系人
	"coalesce(ship.ship_weight,0) as ship_weight,"+	//计划重量
	"coalesce(ship.load_weight,0) as load_weight,"+	//提货重量
	"coalesce(ship.sign_weight,0) as sign_weight,"+	//签收重量
	"coalesce(ship.loss_weight,0) as loss_weight,"+	//损耗重量
	"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' left join "+ user +".location origin on origin.id = ship.origin left join "+ user +".location dest on dest.id = ship.dest where ship.driver1 = '"+ driver +"'"
	return header_sql;
}

function getHeadByDriver2Sql(user,driver) {
	var header_sql = "select ship.id,ship.shipment_no,ship.origin_name,ship.dest_name,ship.carrier_name,ship.driver1_name,ship.vehicle_no,"+
	"coalesce(to_char(ship.plan_arrival_time,'yyyy-mm-dd hh24:mi'),'') as plan_arrival_time,"+	//要求到厂时间
	"coalesce(to_char(ship.latest_exw_time,'yyyy-mm-dd hh24:mi'),'') as latest_exw_time,"+	//最晚交付时间
	"coalesce(to_char(ship.insert_date,'yyyy-mm-dd hh24:mi'),'') as insert_date,"+	//创建日期
	"coalesce(to_char(ship.actual_extract_time,'yyyy-mm-dd hh24:mi'),'') as actual_extract_time,"+	//实际到厂日期
	"coalesce(to_char(ship.shipment_date,'yyyy-mm-dd hh24:mi'),'') as shipment_date,"+	//实际发运日期
	"coalesce(to_char(ship.actual_arrival_time,'yyyy-mm-dd hh24:mi'),'') as actual_arrival_time,"+	//实际到达日期
	"coalesce(to_char(ship.sign_time,'yyyy-mm-dd hh24:mi'),'') as sign_time,"+	//实际签收日期
	"ch.label as shipment_status_label,"+	//运单状态
	"coalesce(origin.road,'') as origin_detail_address,"+	//发货地详细地址
	"coalesce(origin.contact,'') as origin_contact,"+	//发货地联系人
	"coalesce(dest.road,'') as dest_collect_address,"+	//收货地详细地址
	"coalesce(dest.contact,'') as dest_contact,"+	//收货地联系人
	"coalesce(ship.ship_weight,0) as ship_weight,"+	//计划重量
	"coalesce(ship.load_weight,0) as load_weight,"+	//提货重量
	"coalesce(ship.sign_weight,0) as sign_weight,"+	//签收重量
	"coalesce(ship.loss_weight,0) as loss_weight,"+	//损耗重量
	"coalesce(ship.remark,'') from "+ user +".shipment ship left join "+ user +".choice ch on ch.value = ship.shipment_status and ch.category = 'shipment_status' left join "+ user +".location origin on origin.id = ship.origin left join "+ user +".location dest on dest.id = ship.dest where ship.driver2 = '"+ driver +"'"
	return header_sql;
}

function getItemByHeadSql(user,shipment) {
	var items_sql = "select oml.id,oml.shipment,oml.product_name,"+
	"coalesce(oml.ship_weight,0) as ship_weight,"+	//计划重量
	"coalesce(oml.load_weight,0) as load_weight,"+	//提货重量
	"coalesce(oml.sign_weight,0) as sign_weight,"+	//签收重量
	"coalesce(oml.loss_weight,0) as loss_weight"+	//损耗重量
	" from "+ user +".order_movement_line oml where oml.shipment = '"+ shipment +"'";
	return items_sql;
}

//司机小程序修改密码
mobileActions.miniChangeDriverPassword = function ($, request, response) {
	logmsg("=========miniChangeDriverPassword=======开始======");
    var data = request.body.aux;
	var message = '修改成功';
	logmsg("=========data========" + data);
	// var original_password = data.original_password;
	var new_password = data.new_password;
	var new_password_again = data.new_password_again;
	// logmsg("=========original_password========" + original_password);
	logmsg("=========new_password========" + new_password);
	logmsg("=========new_password_again========" + new_password_again);

	//校验输入
	// if (common.isNullOrEmpty(original_password)) {
	// 	message = '请输入原密码'
	// }
	if (common.isNullOrEmpty(new_password)) {
		message = '请输入新密码'
	}
	if (common.isNullOrEmpty(new_password_again)) {
		message = '请输入再次输入新密码'
	}
	if (new_password != new_password_again) {
		message = '两次输入的新密码不一致'
	}


	var wx_open_id = $.openId;//获取openId
	//查询司机信息
	var driver_check= $.queryService.select("rg_driver_page").eq("wx_open_id",wx_open_id).find();
	// .eq("mini_password",original_password)
	if (!driver_check) {
		message = '查不到司机信息，请刷新后重试'
	}else {
		$.queryService.createUpdate("party").eq("id",driver_check.id).set("mini_password",new_password).update();
	}

    var dateMap = common.hashMap();
	if(message == '修改成功'){
    	dateMap.put("type","success");
	}else{
    	dateMap.put("type","error");
	}

	logmsg("=========miniChangeDriverPassword=======结束======");
    response.data = dateMap;
	response.message = message;
}
