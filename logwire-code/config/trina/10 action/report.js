var ReportData = Java.type("logwire.core.meta.report.ReportData");
var Maps = Java.type("com.google.common.collect.Maps");
var Lists = Java.type("com.google.common.collect.Lists");
var ListMapDataSource = Java.type("logwire.web.service.report.ListMapDataSource");

var JRXmlLoader = Java.type("net.sf.jasperreports.engine.xml.JRXmlLoader")
var JasperCompileManager = Java.type("net.sf.jasperreports.engine.JasperCompileManager")
var JasperFillManager = Java.type("net.sf.jasperreports.engine.JasperFillManager")
var JRPdfExporter = Java.type("net.sf.jasperreports.engine.export.JRPdfExporter")
var JRXlsExporter = Java.type("net.sf.jasperreports.engine.export.JRXlsExporter")
var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream")
var SimpleExporterInput = Java.type("net.sf.jasperreports.export.SimpleExporterInput");
var SimpleOutputStreamExporterOutput = Java.type("net.sf.jasperreports.export.SimpleOutputStreamExporterOutput");

var OutputStream = Java.type("java.io.OutputStream")
var JasperPrintManager = Java.type("net.sf.jasperreports.engine.JasperPrintManager")
var JasperExportManager = Java.type("net.sf.jasperreports.engine.JasperExportManager")
var SimpleXlsxReportConfiguration = Java.type("net.sf.jasperreports.export.SimpleXlsxReportConfiguration")
var URLEncoder = Java.type("java.net.URLEncoder")
var BigDecimal= Java.type("java.math.BigDecimal")
function logmsg(msg) {
	common.getLogger("***reports***").info(msg);
}

// 国内委托书-预览/下载/打印
reports.inlandMeandate = function (actionContext, actionData) {
	var rows = actionData.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = actionContext.getQueryService();
	var reportService =actionContext.getReportService();

	if (rows[0].parcel_zone == '国内组件') {
		var inlandZujianMeandateData = common.hashMap();
		if (_isNullOrEmpty(rows[0].order_base_gid)) {
			var inlandZujianMeandateData = common.getInlandZujianMeandate(queryService,reportService,rows);
		}else {
			var inlandZujianMeandateData = common.getInlandZujianMeandateScp(queryService,reportService,rows);
		}
		return new ReportData("inland_zujian", inlandZujianMeandateData.get("zujianHeadData"), inlandZujianMeandateData.get("zujianParas"));
	}else {
		var inlandLiaojianMeandateData = common.hashMap();
		if (_isNullOrEmpty(rows[0].order_base_gid)) {
			var inlandLiaojianMeandateData = common.getInlandLiaojianMeandate(queryService,reportService,rows);
		}else {
			var inlandLiaojianMeandateData = common.getInlandLiaojianMeandateScp(queryService,reportService,rows);
		}
		return new ReportData("inland_liaojian", inlandLiaojianMeandateData.get("liaojianHeadData"), inlandLiaojianMeandateData.get("liaojianParas"));
	}
}

// 国内委托书发送邮件
actions.sendInlandMeandate = function($,namespace, request, response) {
  logmsg("========sendInlandMeandate4Otm=======")
	var rows = request.body.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = $.getQueryService();
	var reportService =$.getReportService();
	var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var serv_email_map = common.hashMap();

	// 1、根据勾选的运单按提单号分组-attribute12，再分别查询运单号
	// shipment_gid,shipment_xid,attribute12,parcel_zone,attribute1,order_base_gid,servprov_gid,attribute6
	var map_group_attribute12 = common.hashMap();
	for (var i = 0; i < rows.length; i++) {
		if (!map_group_attribute12.get(rows[i].attribute12)) {
			map_group_attribute12.put(rows[i].attribute12,rows[i]);
		}
	}
	// 2、分别调用发送委托书功能
	for (var key in map_group_attribute12) {
		var map = map_group_attribute12.get(key);
		var list = common.arrayList();
		list.add(map);
		var emailList = common.arrayList();
		// 2.1、校验是否已发送委托书
		var check_list = $.queryService.select("meandate_send_log").eq("attribute12",key).eq("is_active",'1').findAll();
		if (check_list.size() > 0) {
			// 230511 gaoyang 增加校验是否全部运单都发送，不是全部，则发送，是全部则报错
			var check_bs_senddate_sql = "select count(1) as countt from shipment where attribute12 = '"+ key +"' and send_email_date is null";
			logmsg("========check_bs_senddate_sql========" + check_bs_senddate_sql);
			var check_bs_senddate = $.queryService.jdbcTemplate.queryForList(check_bs_senddate_sql);
			logmsg("========check_bs_senddate========" + check_bs_senddate);
			if (_isNullOrEmpty(check_bs_senddate[0].countt) || check_bs_senddate[0].countt <= 0) {
				throw '提单['+ key +']已于['+ check_list[0].send_email_date +']发送委托书，不能重复发送'
			}
		}
		// 2.2、查询供应商邮箱并校验
		if (_isNullOrEmpty(map.servprov_gid)) {
			throw '运输计划['+ map.shipment_xid +']承运商不能为空'
		}else {
			// 2.2.1、检查【serv_email_map】中是否有值，有直接获取，没有则查询
			if (!serv_email_map.get(map.servprov_gid)) {
				var servprov = $.queryService.select("location").eq("location_gid",map.servprov_gid).findAll();
				if (servprov.length <= 0) {
					throw '根据承运商['+ map.servprov_gid +']查询不到运输点数据'
				}else {
					var emails = servprov[0].attribute4;
					if (_isNullOrEmpty(emails)) {
						throw '承运商['+ map.servprov_gid +']未维护邮箱数据'
					}else {
						serv_emailList = emails.toString().split(',');
						logmsg("========serv_emailList========" + serv_emailList)
						logmsg("========serv_emailList.length========" + serv_emailList.length)
						if (serv_emailList.length <= 0) {
							throw '承运商['+ map.servprov_gid +']未维护邮箱数据'+serv_emailList
						}else {
							serv_email_map.put(map.servprov_gid,serv_emailList);
						}
					}
				}
			}
			var serv_emailList = serv_email_map.get(map.servprov_gid);
			// 2.2.2、校验数据来源：发货通知？订单导入？
			var check_scp = true;
			if (_isNullOrEmpty(map.order_base_gid)) {
				check_scp = false;	//无基础订单外键，来源是订单导入，按原来模式查询
			}
			// 3、区分国内组件、国内料件，使用不同的公共发放
			if (map.parcel_zone == '国内组件') {
				// 3.1、国内组件
				var inlandZujianMeandateData = common.hashMap();
				if (!check_scp) {
					inlandZujianMeandateData = common.getInlandZujianMeandate(queryService,reportService,list);
				}else {
					inlandZujianMeandateData = common.getInlandZujianMeandateScp(queryService,reportService,list);
				}
				var reportData = new ReportData("inland_zujian", inlandZujianMeandateData.get("zujianHeadData"), inlandZujianMeandateData.get("zujianParas"));

				// 本地地址
				// var jrxml = "E:/project/TRINA-4/project/Trina4/logwire-code/report/inland_zujian.jrxml";
				// 测试地址
				var jrxml = "/opt/logwire/trina/report/inland_zujian.jrxml";
				var jasperDesign = JRXmlLoader.load(jrxml);
				var jasperReport = JasperCompileManager.compileReport(jasperDesign);
				var mainData = reportData.getMainData();

				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandZujianMeandateData.get("zujianParas"), new ListMapDataSource(mainData));

				var excelExporter = new JRXlsExporter();
				var excelOutstream = new ByteArrayOutputStream();
				excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
				excelExporter.exportReport();

				// var title="委托书提醒邮件";
				// var title = map.attribute12 + ' ' + (_isNullOrEmpty(map.attribute6)? '' : map.attribute6) + '托运信息';
				var title = (_isNullOrEmpty(map.attribute6)? '' : (map.attribute6 + '+')) + map.attribute12 + ' ' + '托运信息';
				var content = "您好！您有以下委托书，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t";
				serv_emailList.forEach(function (item) {
					// 检查承运商邮箱是否存在特殊字符
					logmsg("===========item===========" + item);
					if (common.checkSpecialStr(item.toString())) {
						throw '承运商['+ map.servprov_gid +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
					}
					emailList.add(item);
				});
				if (otmHost.indexOf('otm.trinasolar')<0) {
					logmsg("======组件=====" + otmHost);
					// title="委托书提醒邮件";
					title = '【测试】' + (_isNullOrEmpty(map.attribute6)? '' : (map.attribute6 + '+')) + map.attribute12 + ' ' + '托运信息';
					// emailList = testMail4Zujian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length)

				// var excelFileName = "委托书(" + map.attribute12 + ").xls";
				var excelFileName = (_isNullOrEmpty(map.attribute6)? '' : (map.attribute6 + '+')) + map.attribute12 + ' ' + '托运信息.xls';
				// common.sendMeandateEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, pdfFileName, excelOutstream, pdfOutstream);
				common.sendMeandateEmailWithExcel($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, excelOutstream);
			}else {
				// 3.2、国内料件
				var inlandLiaojianMeandateData = common.hashMap();
				if (!check_scp) {
					inlandLiaojianMeandateData = common.getInlandLiaojianMeandate(queryService,reportService,list);
				}else {
					inlandLiaojianMeandateData = common.getInlandLiaojianMeandateScp(queryService,reportService,list);
				}
				var reportData = new ReportData("inland_liaojian", inlandLiaojianMeandateData.get("liaojianHeadData"), inlandLiaojianMeandateData.get("liaojianParas"));

				// 本地地址
				// var jrxml = "E:/project/TRINA-4/project/Trina4/logwire-code/report/inland_liaojian.jrxml";
				// 测试地址
				var jrxml = "/opt/logwire/trina/report/inland_liaojian.jrxml";
				var jasperDesign = JRXmlLoader.load(jrxml);
				var jasperReport = JasperCompileManager.compileReport(jasperDesign);
				var mainData = reportData.getMainData();

				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandLiaojianMeandateData.get("liaojianParas"), new ListMapDataSource(mainData));

				var excelExporter = new JRXlsExporter();
				var excelOutstream = new ByteArrayOutputStream();
				excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
				excelExporter.exportReport();

				// var title="委托书提醒邮件";
				// var title = list[0].attribute12 + ' ' + list[0].attribute6 + '托运信息';
				var title = (_isNullOrEmpty(map.attribute6)? '' : (map.attribute6 + '+')) + map.attribute12 + ' ' + '托运信息';
				var content = "您好！您有以下委托书，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
				serv_emailList.forEach(function (item) {
					// 检查承运商邮箱是否存在特殊字符
					logmsg("===========item===========" + item);
					if (common.checkSpecialStr(item.toString())) {
						throw '承运商['+ list[0].servprov_gid +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
					}
					emailList.add(item);
				});
				if (otmHost.indexOf('otm.trinasolar')<0) {
					logmsg("======料件=====" + otmHost);
					// title="委托书提醒邮件(测试)";
					title = '【测试】' + (_isNullOrEmpty(map.attribute6)? '' : (map.attribute6 + '+')) + map.attribute12 + ' ' + '托运信息';
					// emailList = testMail4Liaojian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length)
				// emailList.addAll(serv_emailList)

				// var excelFileName = "委托书(" + list[0].attribute12 + ").xls";
				var excelFileName = (_isNullOrEmpty(map.attribute6)? '' : (map.attribute6 + '+')) + map.attribute12 + ' ' + '托运信息.xls';
				common.sendMeandateEmailWithExcel($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, excelOutstream);
			}
			// 4、增加委托书发送记录
			$.queryService.createUpdate("shipment").eq("attribute12",map.attribute12).set("send_email_date",common.now()).set("log_email","Y").update();
			//更新邮箱参考号
			var insert_refnum_sql = "insert into shipment_refnum(shipment_gid,shipment_refnum_qual_gid,shipment_refnum_value,domain_name,insert_user,insert_date)";
			insert_refnum_sql = insert_refnum_sql + " select ship.shipment_gid,'TRINA.BOOKING_EMAIL_SENT','"+ emails +"','TRINA','"+ $.userName +"',sysdate-1/3 from shipment ship where ship.attribute12 = '"+ map.attribute12 +"' and not exists(select 1 from shipment_refnum where shipment_gid = ship.shipment_gid and shipment_refnum_qual_gid = 'TRINA.BOOKING_EMAIL_SENT')"
			logmsg("insert_refnum_sql===========" + insert_refnum_sql);
			$.queryService.jdbcTemplate.update(insert_refnum_sql);
			var update_sql = "update shipment_refnum set shipment_refnum_value = '"+ emails +"' where shipment_refnum_qual_gid = 'TRINA.BOOKING_EMAIL_SENT' and shipment_gid in (select shipment_gid from shipment where attribute12 = '"+ map.attribute12 +"')";
			logmsg("update_sql===========" + update_sql);
			$.queryService.jdbcTemplate.update(update_sql);
			var insert_map = common.hashMap();
			insert_map.put("shipment_gid",map.shipment_gid);
			insert_map.put("shipment_xid",map.shipment_xid);
			insert_map.put("bl_no",map.attribute1);
			insert_map.put("attribute12",map.attribute12);
			insert_map.put("send_email_date",common.now());
			insert_map.put("is_active","1");
			$.queryService.insert("meandate_send_log",insert_map);
			// 23-03-03 gaoyang 增加发送委托书邮箱明细记录
			for (var i = 0; i < emailList.length; i++) {
				var insert_line_map = common.hashMap();
				insert_line_map.put("head_id",insert_map.id);
				insert_line_map.put("shipment_gid",map.shipment_gid);
				insert_line_map.put("shipment_xid",map.shipment_xid);
				insert_line_map.put("bl_no",map.attribute1);
				insert_line_map.put("attribute12",map.attribute12);
				insert_line_map.put("send_email_date",common.now());
				insert_line_map.put("email_address",emailList[i]);
				$.queryService.insert("meandate_send_log_detail",insert_line_map);
			}
		}
	}
	response.code = 'none';
	response.message = '发送成功'
}

// 删除国内委托书发送邮件
actions.deleteInlandMeandate = function($,namespace, request, response) {
	logmsg("========deleteInlandMeandate=======")
	var rows = request.body.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = $.getQueryService();
	var reportService =$.getReportService();
	var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var serv_email_map = common.hashMap();

	// 1、根据勾选的运单按提单号分组-attribute12
	// attribute12,parcel_zone,order_base_gid,servprov_gid,shipment_xid,shipment_gid
	var map_group_attribute12 = common.hashMap();
	for (var i = 0; i < rows.length; i++) {
		if (!map_group_attribute12.get(rows[i].attribute12)) {
			var list = common.arrayList();
			list.add(rows[i])
			map_group_attribute12.put(rows[i].attribute12,list);
		}else {
			map_group_attribute12.get(rows[i].attribute12).add(rows[i]);
		}
	}
	// 2、循环提单分组，分别检查是否存在委托书发送记录
	for (var key in map_group_attribute12) {
		logmsg("====key====" + key);
		var list = map_group_attribute12.get(key);
		var emailList = common.arrayList();
		// 2.1、检查该提单下，是否存在委托书发送记录--查询是否有委托书记录-非物理删除，is_active字段标记
		if (_isNullOrEmpty(key)) {
			throw '勾选的运单中有提单号为空'
		}
		var meandate_send_log_list = $.queryService.select("meandate_send_log").eq("attribute12",key).eq("is_active","1").findAll();
		if (meandate_send_log_list.size() <= 0) {
			throw '未查询到提单['+ key +']的委托书发送记录'
		}else {
			var bs_gid_list = common.arrayList();
			var bs_gid_str = ''
			for (var i = 0; i < list.length; i++) {
				if (_isNullOrEmpty(list[i].send_email_date)) {
					throw '运单['+ list[i].shipment_xid +']已删除委托书发送记录，请勿重复删除'
				}
				bs_gid_list.add(list[i].shipment_gid);
				if (i == 0) {
		      bs_gid_str = "'" + list[0].order_base_gid + "'";
		    }else {
		      bs_gid_str = bs_gid_str + ",'" + list[i].order_base_gid + "'";
				}
			}
			// 2.2、将运单的委托书发送时间、物流邮件标记更新为空和N
			$.queryService.createUpdate("shipment").in("shipment_gid",bs_gid_list).set("send_email_date",null).set("log_email","N").update();
			// 2.3、更新该运单的参考号
			var update_ref_sql = "update shipment_refnum set shipment_refnum_value='N' where shipment_gid in ("+ bs_gid_str +") and shipment_refnum_qual_gid='TRINA.BOOKING_EMAIL_SENT'";
			logmsg("update_ref_sql===========" + update_ref_sql);
			$.queryService.jdbcTemplate.update(update_ref_sql);
			// 2.4、检查是否全部删除，是则更新委托书发送记录的is_active=0
			var check_log_sql = "select count(1) as countt from shipment where attribute12 = '"+ key +"' and send_email_date is null";
			logmsg("check_log_sql===========" + check_log_sql);
			var check_log_list = $.queryService.jdbcTemplate.queryForList(check_log_sql)
			logmsg("check_log_list===========" + check_log_list);
			if (_isNullOrEmpty(check_log_list[0].countt) || check_log_list[0].countt <= 0) {
				// 更新is_active为0
				$.queryService.createUpdate("meandate_send_log").eq("attribute12",key).set("is_active","0").update();
			}
			// 2.5、发送提醒邮件
			// 2.5.1、检查【serv_email_map】中是否有值，有直接获取，没有则查询
			if (!serv_email_map.get(list[0].servprov_gid)) {
				var servprov = $.queryService.select("location").eq("location_gid",list[0].servprov_gid).findAll();
				if (servprov.length <= 0) {
					throw '根据承运商['+ list[0].servprov_gid +']查询不到运输点数据'
				}else {
					emails = servprov[0].attribute4;
					if (_isNullOrEmpty(emails)) {
						throw '承运商['+ list[0].servprov_gid +']未维护邮箱数据'
					}else {
						serv_emailList = emails.toString().split(',');
						logmsg("========serv_emailList========" + serv_emailList)
						logmsg("========serv_emailList.length========" + serv_emailList.length)
						if (serv_emailList.length <= 0) {
							throw '承运商['+ list[0].servprov_gid +']未维护邮箱数据'+serv_emailList
						}else {
							serv_email_map.put(list[0].servprov_gid,serv_emailList);
						}
					}
				}
			}
			var serv_emailList = serv_email_map.get(list[0].servprov_gid);
			// 2.5.2、发送邮件
			var title = "运单号为'"+ list[0].shipment_xid +"'、订舱号为：'"+ list[0].attribute12 +"'的运输任务装车计划已取消，请勿安排车辆";
			var content = "运单号为'"+ list[0].shipment_xid +"'、订舱号为：'"+ list[0].attribute12 +"'的运输任务装车计划已取消，请勿安排车辆";
			serv_emailList.forEach(function (item) {
				// 检查承运商邮箱是否存在特殊字符
				logmsg("===========item===========" + item);
				if (common.checkSpecialStr(item.toString())) {
					throw '承运商['+ list[0].servprov_gid +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
				}
				emailList.add(item);
			});
			if (otmHost.indexOf('otm.trinasolar')<0) {
				logmsg("======组件=====" + otmHost);
				var title = "【测试】运单号为'"+ list[0].shipment_xid +"'、订舱号为：'"+ list[0].attribute12 +"'的运输任务装车计划已取消，请勿安排车辆";
			}
			logmsg("===========emailList===========" + emailList);
			logmsg("===========emailList.length=========" + emailList.length);

			common.sendEmailWithOutFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content);
		}
	}

	response.code = 'none';
	response.message = '删除成功'
}
