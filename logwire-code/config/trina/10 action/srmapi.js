function logmsg(msg) {
  common.getLogger("srmapi.js").info(msg);
}
//srm国内费率
actions.srmintms_action = function($,namespace,request,respones){
	var rows = request.body.selectedRows
	logmsg("--------入参为--------"+common.toJson(rows))
	// 发送数据
	var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
	var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')
	logmsg("--------rows--------"+rows)
	var interface_log_map = common.hashMap();
	var error_message=''
	try {
		for (var i = 0; i < rows.length; i++) {
			// [{dataline={rows=[{cost=1000, trunc=4M2平板},
			//                   {cost=1001, trunc=6M8平板},
			//                   {cost=1004, trunc=17M5平板}]},
			//   header={source_location=常州中外运, backup=测试数据, source_city=常州, expiry_date=20190519085211, type=国内招标, version=1,
			//     highspeed=非高速, dest_location=杭州市西湖, dest_city=杭州, supplier=中国邮政物流, effective_date=20190419085211, currency=CNY, biaohao=201802-8A}}]
			var header = rows[i].header
			var source_location = header.source_location

			var backup = header.backup
			var source_city = header.source_city
			var expiry_date = header.expiry_date
			var type = header.type
			var version = header.version
			var highspeed = header.highspeed
			var dest_location = header.dest_location
			var dest_city = header.dest_city
			var supplier = header.supplier
			var effective_date = header.effective_date
			var currency = header.currency
			var biaohao = header.biaohao
			var dataline = rows[i].dataline.rows
			logmsg("----------------dataline" + dataline)
			var servp_check_sql = "SELECT LOCATION_XID FROM LOCATION WHERE IS_ACTIVE= 'Y' AND ATTRIBUTE5='承运商' AND ATTRIBUTE19 = '" + supplier + "'"
			var servp_list = $.jdbcTemplate.queryForList(servp_check_sql)
			logmsg("====" + servp_list + "====")
			if (servp_list.length == 0) {
				throw "承运商：" + supplier + "不在承运商主数据中"
			} else {
				supplier = servp_list[0].LOCATION_XID
			}

			if (!_isNullOrEmpty(source_location)) {
				source_city = null
				var loc_check_sql = "SELECT LOCATION_GID FROM LOCATION WHERE  IS_ACTIVE = 'Y' AND "
				var source_list = $.jdbcTemplate.queryForList(loc_check_sql + "LOCATION_XID = '" + source_location + "'")
				if (source_list.length == 0) {
					throw "起运地：" + source_location + "不在站点的主数据中"
				}
			}

			if (!_isNullOrEmpty(dest_location)) {
				dest_city = null
				var loc_check_sql = "SELECT LOCATION_GID FROM LOCATION WHERE  IS_ACTIVE = 'Y' AND "
				var dest_list = $.jdbcTemplate.queryForList(loc_check_sql + "LOCATION_XID = '" + dest_location + "'")
				if (dest_list.length == 0) {
					throw "目的地：" + dest_location + "不在站点的主数据中"
				}
			}

			if (type != '国内询价' && type != '国内招标' && type != '国内大表格城市-城市' && type != '国内大表格点-点') {
				throw "类型：" + type + "不对,只能为：国内询价，国内招标，国内大表格城市-城市，国内大表格点-点"
			}

			if (highspeed != 'N' && highspeed != 'Y') {
				throw "国内价格仅允许高速 非高速"
			} else if (highspeed == 'N') {
				highspeed = '非高速'
			} else {
				highspeed = '高速'
			}
			for (var j = 0; j < dataline.length; j++) {
				var trunc = dataline[j].trunc
				logmsg("----------------trunc" + trunc)
				var cost = dataline[j].cost
				// XX_P_TRINA_RG_ODI        4M2平板	6M8平板	9M6平板	13M平板	17M5平板	13M厢车	9M6厢车	6M8厢车	4M2厢车	6M8飞翼	9M6飞翼	13M飞翼	配载
				// 按托   XX_P_TRINA_RG_ODI_TLT
				// 不常用的    XX_P_TRINA_RG_ODI_UNUSUAL

				var equi_check_sql = "SELECT EQUIPMENT_GROUP_GID FROM EQUIPMENT_GROUP WHERE EQUIPMENT_GROUP_XID  = '" + trunc + "'"
				var equi_list = $.jdbcTemplate.queryForList(equi_check_sql)
				if (equi_list.length == 0) {
					throw "车型：" + trunc + "不在工具主数据中"
				}

				var propName = "XX_TRINA_RG_INLAND_EDI"
				var cs = null;
				$.jdbcTemplate.execute(
					new CallableStatementCreator({
						createCallableStatement: function (con) {
							try {
								var sql = "{call XX_TRINA_RG_INLAND_EDI(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)}";
								cs = con.prepareCall(sql)
								cs.setString(1, source_city);
								cs.setString(2, source_location);
								cs.setString(3, dest_city);
								cs.setString(4, dest_location);
								cs.setString(5, effective_date);
								cs.setString(6, expiry_date);
								cs.setString(7, biaohao);
								cs.setString(8, supplier);
								cs.setString(9, trunc);
								cs.setString(10, cost);
								cs.setString(11, currency);
								cs.setString(12, backup);
								cs.setString(13, highspeed);
								cs.setString(14, version);
								cs.setString(15, type);
								cs.setString(16, "TRINA.EDI");

								return cs;
							} catch (e) {
								throw ("调用存储过程" + propName + "异常", e);
							}
						}
					}),
					new CallableStatementCallback({
						doInCallableStatement: function (cs) {
							try {
								var result = cs.execute();  // 执行存储过程!
							} catch (e) {
								throw ("调用存储过程" + propName + "异常", e);
							}
						}
					})
				)
				logmsg("--------------00000000-")

			}

		}
	} catch (e) {
		error_message=e
	}
	interface_log_map.put("interface_code","srmintotmsapi");	//接口代码
	interface_log_map.put("interface_name","SRM国内费率");	//接口描述
	interface_log_map.put("interface_type","HTTP");	//接口类型
	interface_log_map.put("external_system","SRM");	//外部系统
	interface_log_map.put("interface_way","接收");	//接口方式
	interface_log_map.put("request_data",common.toJson(rows));	//请求报文
	interface_log_map.put("response_data",error_message);	//响应报文
	if (common.isNullOrEmpty(error_message)){
		interface_log_map.put("interface_status","10");	//接口状态-正常
		$.queryService.insert("interface_log",interface_log_map);
	}else{
		interface_log_map.put("error_message", error_message);	//异常信息
		interface_log_map.put("interface_status", "20");	//接口状态-异常
		//执行异步任务保存日志,然后有异常进行抛出
		var task = $.newTaskContext('srmtotms_action_task')
		var args=[]
		args[0]=interface_log_map
		$.task(task, args)
		throw error_message
	}

   //$.jdbcTemplate.update("call cux3_otm_po_order_pkg.create_po@OTM_TO_ERP(?)",b)

}
actions.srmseatms_action = function($,namespace,request,respones){
	var rows = request.body.selectedRows
	logmsg("--------入参为--------"+common.toJson(rows))
	var CallableStatementCreator = Java.type('org.springframework.jdbc.core.CallableStatementCreator')
	var CallableStatementCallback = Java.type('org.springframework.jdbc.core.CallableStatementCallback')
	var interface_log_map = common.hashMap();
	var error_message=''
	try {
		rows.forEach(function (row) {
			var type = row.header.type
			var biaohao = row.header.biaohao
			var source_location = row.header.source_location
			var dest_location = row.header.dest_location
			var transit = row.header.transit
			var trunc = row.header.trunc
			var cost = row.header.cost
			var supplier = row.header.supplier
			var currency = row.header.currency
			var sail = row.header.sail
			var shippmentdate = row.header.shippmentdate
			var shipcompany = row.header.shipcompany
			var version = row.header.version
			var effective_date = row.header.effective_date
			var expiry_date = row.header.expiry_date
			var backup = row.header.backup
			var tender_num = row.header.tender_num
			var ref_total_cost = row.header.ref_total_cost
			var bill_cost = row.header.bill_cost

			logmsg("=====source_location:" + source_location)

			if (type == '海外直达') {
				var loc_check_sql = "SELECT LOCATION_GID FROM LOCATION WHERE  IS_ACTIVE = 'Y' AND "
				var source_list = $.jdbcTemplate.queryForList(loc_check_sql + "LOCATION_XID = '" + source_location + "'")
				if (source_list.length == 0) {
					throw "起运港：" + source_location + "不在站点的主数据中"
				}

				var dest_list = $.jdbcTemplate.queryForList(loc_check_sql + "( LOCATION_XID = '" + dest_location + "' OR ZONE2 ='" + dest_location + "')")
				if (dest_list.length == 0) {
					throw "目的港：" + dest_location + "不在站点的主数据中"
				}
			} else {
				var loc_check_sql = "SELECT LOCATION_GID FROM LOCATION WHERE ATTRIBUTE5='交通港' AND IS_ACTIVE = 'Y' AND "
				var source_list = $.jdbcTemplate.queryForList(loc_check_sql + "LOCATION_XID = '" + source_location + "'")
				if (source_list.length == 0) {
					throw "起运港：" + source_location + "不在交通港的主数据中"
				}

				var dest_list = $.jdbcTemplate.queryForList(loc_check_sql + "( LOCATION_XID = '" + dest_location + "' OR ZONE2 ='" + dest_location + "')")
				if (dest_list.length == 0) {
					throw "目的港：" + dest_location + "不在交通港的主数据中"
				}
			}


			if (type != '海外海运招标' && type != '海外海运约价' && type != '海外海运询价' && type != '海外直达') {
				throw "类型：" + type + "不对"
			}

			if (transit != 'N' && transit != 'Y') {
				throw "海外价格仅允许'中转'或'非中转'"
			} else if (transit == 'N') {
				transit = '非中转'
			} else {
				transit = '中转'
			}

			var equi_check_sql = "SELECT EQUIPMENT_GROUP_GID FROM EQUIPMENT_GROUP WHERE EQUIPMENT_GROUP_XID  = '" + trunc + "'"
			var equi_list = $.jdbcTemplate.queryForList(equi_check_sql)
			if (equi_list.length == 0) {
				throw "箱型/空运：" + trunc + "不在工具主数据中"
			}

			var servp_check_sql = "SELECT LOCATION_XID FROM LOCATION WHERE IS_ACTIVE='Y' AND ATTRIBUTE5='承运商' AND ATTRIBUTE19 = '" + supplier + "'"
			var servp_list = $.jdbcTemplate.queryForList(servp_check_sql)
			if (servp_list.length == 0) {
				throw "承运商：" + supplier + "不在承运商主数据中"
			} else {
				supplier = servp_list[0].LOCATION_XID
			}

			$.jdbcTemplate.execute(
				new CallableStatementCreator({
					createCallableStatement: function (con) {
						try {
							var sea_rg_sql = "{call XX_TRINA_RG_SEA_EDI(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)}"
							var proc_para = con.prepareCall(sea_rg_sql)
							proc_para.setString(1, source_location)
							proc_para.setString(2, dest_location)
							proc_para.setString(3, effective_date)
							proc_para.setString(4, expiry_date)
							proc_para.setString(5, biaohao)
							proc_para.setString(6, supplier)
							proc_para.setString(7, backup)
							proc_para.setString(8, shipcompany)
							proc_para.setString(9, shippmentdate)
							proc_para.setString(10, sail)
							proc_para.setString(11, transit)
							proc_para.setString(12, version)
							proc_para.setString(13, trunc)
							proc_para.setString(14, type)
							proc_para.setString(15, cost)
							proc_para.setString(16, currency)
							proc_para.setString(17, bill_cost)
							proc_para.setString(18, tender_num)
							proc_para.setString(19, ref_total_cost)
							proc_para.setString(20, "TRINA.EDI")
							return proc_para
						} catch (e) {
							throw ("调用存储过程 XX_TRINA_RG_SEA_EDI 异常", e)
						}
					}
				}),
				new CallableStatementCallback({
					doInCallableStatement: function (cs) {
						try {
							var result = cs.execute()
						} catch (e) {
							throw ("调用存储过程 XX_TRINA_RG_SEA_EDI 异常", e)
						}
					}
				})
			)
		})
	} catch (e) {
		error_message=e;
	}
	interface_log_map.put("interface_code","srmseatotmsapi");	//接口代码
	interface_log_map.put("interface_name","SRM海运费率");	//接口描述
	interface_log_map.put("interface_type","HTTP");	//接口类型
	interface_log_map.put("external_system","SRM");	//外部系统
	interface_log_map.put("interface_way","接收");	//接口方式
	interface_log_map.put("request_data",common.toJson(rows));	//请求报文
	interface_log_map.put("response_data",error_message);	//响应报文
	if (common.isNullOrEmpty(error_message)){
		interface_log_map.put("interface_status","10");	//接口状态-正常
		$.queryService.insert("interface_log",interface_log_map);
	}else{
		interface_log_map.put("error_message", error_message);	//异常信息
		interface_log_map.put("interface_status", "20");	//接口状态-异常
		//执行异步任务保存日志,然后有异常进行抛出
		var task = $.newTaskContext('srmseatms_action_task')
		var args=[]
		args[0]=interface_log_map
		$.task(task, args)
		throw error_message
	}


}
//异步执行亿海蓝海运节点更新的方法
tasks.srmtotms_action_task = function ($, taskContext, args) {
	var interface_log_map=args[0]
	logmsg("=======要插入的数据为"+common.toJson(interface_log_map))
	$.queryService.insert("interface_log",interface_log_map);

}