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
	common.getLogger("***tms_report***").info(msg);
}

// 国内委托书-预览/下载/打印
reports.tmTbuInlandMeandate = function (actionContext, actionData) {
	var rows = actionData.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = actionContext.getQueryService();
	var reportService =actionContext.getReportService();

  var tmTbuInlandMeandateData = common.getTmTbuInlandZhijiaMeandate(queryService,reportService,rows);
  return new ReportData("inland_zhijia1", tmTbuInlandMeandateData.get("zhijiaHeadData"), tmTbuInlandMeandateData.get("zhijiaParas"));
}

common.getTmTbuInlandZhijiaMeandate = function(queryService,reportService,rows){
  var tmTbuInlandMeandateData = common.hashMap();

  // 1、按提单号去重、分组
	var blNoMap = common.hashMap();
	var blNoStr = '';
	for (var i = 0; i < rows.length; i++) {
    if (!blNoMap[rows[i].bl_no]) {
      blNoMap[rows[i].bl_no] = rows[i];
      blNoStr = getBlNoStr(blNoStr,rows[i].bl_no);
    }
	}
	logmsg("====blNoMap====" + blNoMap);
	logmsg("====blNoStr====" + blNoStr);
  // 2、按提单号分别查询数据
	var zhijiaLineMap = common.hashMap();
	var zhijiaShipLineMap = common.hashMap();
	var zhijiaHeadData = common.arrayList();
  // 2.1、查询头数据
  var zhijiaHeadDataSql = "SELECT BS.BL_NO AS BL_NO, TO_CHAR(MIN(BS.local_etd) + 1/3,'YYYY-mm-dd') AS PICKUP_DATE, SUM(BS.pallets) AS PACKING_NUM, SUM(BS.weight) as TOTAL_WEIGHT, SUM(BS.volume) as TOTAL_VOLUME FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO IN ("+ blNoStr +") GROUP BY BS.BL_NO";
  zhijiaHeadData = queryService.jdbcTemplate.queryForList(zhijiaHeadDataSql);
  logmsg("====zhijiaHeadData==1==" + zhijiaHeadData);
  for (var i = 0; i < zhijiaHeadData.length; i++) {
		zhijiaHeadData[i].PACKING_NUM = common.isNullOrEmpty(zhijiaHeadData[i].PACKING_NUM) ? '' : zhijiaHeadData[i].PACKING_NUM.toString();
    zhijiaHeadData[i].TOTAL_WEIGHT = common.isNullOrEmpty(zhijiaHeadData[i].TOTAL_WEIGHT) ? new BigDecimal(0) : zhijiaHeadData[i].TOTAL_WEIGHT;
		zhijiaHeadData[i].TOTAL_VOLUME = common.isNullOrEmpty(zhijiaHeadData[i].TOTAL_VOLUME) ? new BigDecimal(0) : zhijiaHeadData[i].TOTAL_VOLUME;
		zhijiaHeadData[i].REMARK = '';

    var sourLocListSql = "select loc1.id,loc1.description from tri_tm_shipment bs left join tri_md_location loc1 on loc1.id = bs.source_location_id where bs.bl_no = '"+ zhijiaHeadData[i].bl_no +"' group by loc1.id,loc1.description";
    var sourLocList = queryService.jdbcTemplate.queryForList(sourLocListSql);
		var destLocListSql = "select loc2.id,loc2.description from tri_tm_shipment bs left join tri_md_location loc2 on loc2.id = bs.dest_location_id where bs.bl_no = '"+ zhijiaHeadData[i].bl_no +"' group by loc2.id,loc2.description";
    var destLocList = queryService.jdbcTemplate.queryForList(destLocListSql);
    if (sourLocList.length > 0) {
      var pickup_addr = '';
      var pickup_contact = '';
      var sourLocIdList = common.arrayList();
      for (var j = 0; j < sourLocList.length; j++) {
        sourLocIdList.add(sourLocList[j].id);
        var sour_description = common.isNullOrEmpty(sourLocList[j].description) ? '' : sourLocList[j].description;
        if (pickup_addr == '' && sour_description != '') {
          pickup_addr = sour_description;
        }else {
          if (sour_description != '') {
            pickup_addr = pickup_addr + '\t\n' + sour_description;
          }
        }
      }

      if (sourLocIdList.length > 0) {
        var sourContactList = queryService.select("md_contact").in("location_id",sourLocIdList).findAll();
        for (var j = 0; j < sourContactList.length; j++) {
          if(sourContactList[j].tbu){
            var sour_linkman = common.isNullOrEmpty(sourContactList[j].name) ? '' : sourContactList[j].name;
            var sour_tel = common.isNullOrEmpty(sourContactList[j].tel) ? '' : sourContactList[j].tel;

            var sour_contact = '';
            if (sour_linkman != '' && sour_tel == '') {
              sour_contact = sour_linkman;
            }else if (sour_linkman == '' && sour_tel != '') {
              sour_contact = sour_tel;
            }else if (sour_linkman != '' && sour_tel != '') {
              sour_contact = sour_linkman + '-' +sour_tel;
            }

            if (sour_contact != '') {
              if (pickup_contact == '') {
                pickup_contact = sour_contact
              }else {
                pickup_contact = pickup_contact + '\t\n' + sour_contact
              }
            }
          }
        }
      }

      if (pickup_addr != '') {
        zhijiaHeadData[i].PICKUP_ADDR = pickup_addr;
      }
      if (pickup_contact != '') {
        zhijiaHeadData[i].PICKUP_CONTACT = pickup_contact;
      }
    }

    if (destLocList.length > 0) {
      var delivery_addr = '';
      var delivery_contact = '';
      var destLocIdList = common.arrayList();
      for (var j = 0; j < destLocList.length; j++) {
        destLocIdList.add(destLocList[j].id);
        var dest_description = common.isNullOrEmpty(destLocList[j].description) ? '' : destLocList[j].description;
        if (delivery_addr == '' && dest_description != '') {
          delivery_addr = dest_description;
        }else {
          if (dest_description != '') {
            delivery_addr = delivery_addr + '\t\n' + dest_description;
          }
        }
      }

      if (destLocIdList.length > 0) {
        var destContactList = queryService.select("md_contact").in("location_id",destLocIdList).findAll();
        for (var j = 0; j < destContactList.length; j++) {
          if(destContactList[j].tbu){
            var dest_linkman = common.isNullOrEmpty(destContactList[j].name) ? '' : destContactList[j].name;
            var dest_tel = common.isNullOrEmpty(destContactList[j].tel) ? '' : destContactList[j].tel;

            var dest_contact = '';
            if (dest_linkman != '' && dest_tel == '') {
              dest_contact = dest_linkman;
            }else if (dest_linkman == '' && dest_tel != '') {
              dest_contact = dest_tel;
            }else if (dest_linkman != '' && dest_tel != '') {
              dest_contact = dest_linkman + '-' +dest_tel;
            }

            if (dest_contact != '') {
              if (delivery_contact == '') {
                delivery_contact = dest_contact
              }else {
                delivery_contact = delivery_contact + '\t\n' + dest_contact
              }
            }
          }
        }
      }

      if (delivery_addr != '') {
        zhijiaHeadData[i].DELIVERY_ADDR = delivery_addr;
      }
      if (delivery_contact != '') {
        zhijiaHeadData[i].DELIVERY_CONTACT = delivery_contact;
      }
    }
  }
  // 2.2、查询货品明细数据
  for (var key in blNoMap) {
    logmsg("====key====" + key);
		var itemDataSql = "select t.* from (select item.product_name as GOODS_NAME,max(item.shipment_line_id) as GROUP_BY,count(item.id) as PACKING_NUM,max(item.gross_weight) as PACKING_WEIGHT,max(line.volume) as PACKING_VOLUME,max(line.length) as PACKING_LENGTH,max(line.width) as PACKING_WIDTH,max(line.height) as PACKING_HEIGHT,max(line.specification) as PACKING_UNIT from tri_tm_shipment_item item left join tri_tm_shipment_line line on item.shipment_line_id = line.id left join tri_tm_shipment ship on ship.id = item.shipment_id where ship.bl_no = '"+ key +"' group by item.product_name) t order by GROUP_BY";
		var zhijiaLineData = queryService.jdbcTemplate.queryForList(itemDataSql);
	  logmsg("====zhijiaLineData==111==" + zhijiaLineData);
		var group_by_field;
		for (var i = 0; i < zhijiaLineData.length; i++) {
			var groupByField = common.isNullOrEmpty(zhijiaLineData[i].GROUP_BY) ? '' : zhijiaLineData[i].GROUP_BY.toString();
			if (!group_by_field) {
				group_by_field = groupByField
			}else {
				if (group_by_field == groupByField) {
					groupByField = '合并'
				}else {
					group_by_field = groupByField;
				}
			}
			zhijiaLineData[i].GROUP_BY = groupByField;
			zhijiaLineData[i].PACKING_NUM = common.isNullOrEmpty(zhijiaLineData[i].PACKING_NUM) ? '' : zhijiaLineData[i].PACKING_NUM.toString();
			zhijiaLineData[i].PACKING_WEIGHT = common.isNullOrEmpty(zhijiaLineData[i].PACKING_WEIGHT) ? new BigDecimal(0) : zhijiaLineData[i].PACKING_WEIGHT;
			zhijiaLineData[i].PACKING_VOLUME = common.isNullOrEmpty(zhijiaLineData[i].PACKING_VOLUME) ? new BigDecimal(0) : zhijiaLineData[i].PACKING_VOLUME;
      zhijiaLineData[i].PACKING_UNIT = common.isNullOrEmpty(zhijiaLineData[i].PACKING_UNIT) ? '' : zhijiaLineData[i].PACKING_UNIT.toString();
      zhijiaLineData[i].PACKING_LENGTH = common.isNullOrEmpty(zhijiaLineData[i].PACKING_LENGTH) ? '' : zhijiaLineData[i].PACKING_LENGTH.toString();
      zhijiaLineData[i].PACKING_WIDTH = common.isNullOrEmpty(zhijiaLineData[i].PACKING_WIDTH) ? '' : zhijiaLineData[i].PACKING_WIDTH.toString();
      zhijiaLineData[i].PACKING_HEIGHT = common.isNullOrEmpty(zhijiaLineData[i].PACKING_HEIGHT) ? '' : zhijiaLineData[i].PACKING_HEIGHT.toString();
		}
	  logmsg("====zhijiaLineData==222==" + zhijiaLineData);
    var zhijiaLineDataSource = new ListMapDataSource(zhijiaLineData);
    zhijiaLineMap.put(key, zhijiaLineDataSource);

    var zhijiaShipLineDataSql = "SELECT BS.shipment_no AS SHIPMENT_XID, BS.equipment AS VEHICLE_TYPE, BS.truck_no AS PLATE_NO, BS.driver_name AS DRIVER_NO, BS.driver_tel AS MOBILE_NO, BS.order_remark AS OTHER_REMARK, BS.pallets as PALLET_NUM FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO = '"+ key +"'";
    var zhijiaShipLineData = queryService.jdbcTemplate.queryForList(zhijiaShipLineDataSql);
    for (var i = 0; i < zhijiaShipLineData.length; i++) {
			zhijiaShipLineData[i].PALLET_NUM = common.isNullOrEmpty(zhijiaShipLineData[i].PALLET_NUM) ? new BigDecimal(0) : zhijiaShipLineData[i].PALLET_NUM;
			zhijiaShipLineData[i].OTHER_REMARK = common.isNullOrEmpty(zhijiaShipLineData[i].OTHER_REMARK) ? '' : zhijiaShipLineData[i].OTHER_REMARK;
      zhijiaShipLineData[i].TRUCK_WEIGHT = '0';
      zhijiaShipLineData[i].MILEAGE = '0';
    }
	  logmsg("====zhijiaShipLineData====" + zhijiaShipLineData);
    var zhijiaShipLineDataSource = new ListMapDataSource(zhijiaShipLineData);
    zhijiaShipLineMap.put(key, zhijiaShipLineDataSource);
  }
  // 2.3、查询运单数据
  // 3、获取报表文件、构造数据
  var zhijiaParas = common.hashMap();

  var inland_zhijia_shipline = reportService.getJasperReport("inland_zhijia_shipline");//文件名
  zhijiaParas.put("inland_zhijia_shipline",inland_zhijia_shipline);
  zhijiaParas.put("inland_zhijia_shipline_data",zhijiaShipLineMap);
  var inland_zhijia_line = reportService.getJasperReport("inland_zhijia_line1");//文件名
  zhijiaParas.put("inland_zhijia_line",inland_zhijia_line);
  zhijiaParas.put("inland_zhijia_line_data",zhijiaLineMap);
  logmsg("====zhijiaParas====" + zhijiaParas);
	tmTbuInlandMeandateData.put("zhijiaHeadData",zhijiaHeadData);
	logmsg("====zhijiaHeadData====" + zhijiaHeadData);
	tmTbuInlandMeandateData.put("zhijiaParas",zhijiaParas);
	return tmTbuInlandMeandateData;
}

function getBlNoStr(str1,str2) {
	if (str1 == '') {
		str1 = "'" + str2 + "'";
	}else {
		str1 = str1 + ",'" + str2 + "'";
	}
	return str1;
}

// 国内支架委托书发送邮件
actions.sendTmTbuInlandMeandate = function($,namespace, request, response) {
	logmsg("========sendTmTbuInlandMeandate====start===")
	var rows = request.body.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = $.getQueryService();
	var reportService =$.getReportService();
	// var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
	logmsg("========otmHost=======" + otmHost)
	var serv_email_map = common.hashMap();
	var serv_email_by_bl_no = common.hashMap();
	var user_email = common.hashMap();

	// 1、根据勾选的运单按提单号分组-bl_no，再分别查询运单号
	var map_group_bl_no = common.hashMap();
	var bl_no_list = common.arrayList();
	for (var i = 0; i < rows.length; i++) {
		if (!map_group_bl_no.get(rows[i].bl_no)) {
			map_group_bl_no.put(rows[i].bl_no,rows[i]);
		}
		bl_no_list.add(rows[i].bl_no);
	}
	// 2、分别调用发送委托书功能
	var ccBaseModel = $.queryService.select("md_base_data").isNull("is_active").eq("query_type","TBU_INLAND_EMAIL").findAll();
	for (var key in map_group_bl_no) {
		var map = map_group_bl_no.get(key);
		var list = common.arrayList();
		list.add(map);
		var emailList = common.arrayList();	//收件人
		var emailCCList = common.arrayList();	//抄送人

		// 2.1、校验是否已发送委托书--是否全部运单都发送，不是全部，则发送，是全部则报错
		var check_bs_senddate_sql = "select count(1) as countt from tri_tm_shipment where bl_no = '"+ key +"' and (send_email_date is null or serv_email is null)";
		logmsg("========check_bs_senddate_sql========" + check_bs_senddate_sql);
		var check_bs_senddate = queryService.jdbcTemplate.queryForList(check_bs_senddate_sql);
		logmsg("========check_bs_senddate========" + check_bs_senddate);
		if (common.isNullOrEmpty(check_bs_senddate[0].countt) || check_bs_senddate[0].countt <= 0) {
			throw '提单['+ key +']已于发送委托书，不能重复发送'
		}
		// 2.2、查询供应商邮箱并校验
		if (common.isNullOrEmpty(map.carrier_id) || common.isNullOrEmpty(map.carrier)) {
			throw '运单['+ map.shipment_no +']承运商不能为空'
		}else {
			// 2.2.1、检查【serv_email_map】中是否有值，有直接获取，没有则查询
			if (!serv_email_map.get(map.carrier_id)) {
				var servprov = queryService.select("md_party").eq("id",map.carrier_id).findAll();
				if (servprov.length <= 0) {
					throw '根据承运商['+ map.carrier +']查询不到运输点数据'
				}else {
					var servprovContact = queryService.select("md_contact").eq("party_id",map.carrier_id).findAll();
					if (servprovContact.length <= 0) {
						throw '承运商['+ map.carrier +']未维护联系人信息'
					}else {
						var emails = '';
						for (var i = 0; i < servprovContact.length; i++) {
							if (!common.isNullOrEmpty(servprovContact[i].email)) {
								emails = (emails=='') ? servprovContact[i].email : emails+','+servprovContact[i].email;
							}
						}
						if (emails == '') {
							throw '承运商['+ map.carrier +']维护的联系人数据，未填写邮箱信息'
						}else {
							logmsg("========emails========" + emails)
							serv_email_map.put(map.carrier_id,emails);
						}
					}
				}
			}
			var emails = serv_email_map.get(map.carrier_id);
			var serv_emailList = emails.toString().split(',');
			serv_email_by_bl_no.put(key,emails);
			// 3、获取委托书文件
			var tmTbuInlandMeandateData = common.getTmTbuInlandZhijiaMeandate(queryService,reportService,list);
			var reportData = new ReportData("inland_zhijia1", tmTbuInlandMeandateData.get("zhijiaHeadData"), tmTbuInlandMeandateData.get("zhijiaParas"));

			var jrxml = "/u01/grea/logwire/projects/report/inland_zhijia1.jrxml";
			var jasperDesign = JRXmlLoader.load(jrxml);
			var jasperReport = JasperCompileManager.compileReport(jasperDesign);
			var mainData = reportData.getMainData();

			var jasperPrint = JasperFillManager.fillReport(jasperReport, tmTbuInlandMeandateData.get("zhijiaParas"), new ListMapDataSource(mainData));

			var excelExporter = new JRXlsExporter();
			var excelOutstream = new ByteArrayOutputStream();
			excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
			excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
			excelExporter.exportReport();

			// 4、构造邮件信息
			// 4.1、主题
			// 邮件主题：XX项目+提货日期+货代（最好是货代简称标识）+ 几车+车型
			var title_project = common.isNullOrEmpty(map.project_id) ? '' : (map.project_id + '+');
			var title_date = common.isNullOrEmpty(map.local_etd) ? '' : (new Date(map.local_etd).toLocaleDateString() + '+');
			var title_serv = common.isNullOrEmpty(map.carrier) ? '' : (map.carrier + '+');
			var content_serv = common.isNullOrEmpty(map.carrier) ? '货代' : map.carrier;
			var getTitleSql = "select equipment,count(1) as countt from tri_tm_shipment where bl_no = '"+ key +"' group by equipment";
			var getTitleData = $.queryService.jdbcTemplate.queryForList(getTitleSql);
			var title_count = 0;
			var title_equipment = '';
			if (getTitleData.length > 0) {
				for (var i = 0; i < getTitleData.length; i++) {
					title_count = title_count + getTitleData[i].countt;
					title_equipment = (title_equipment == '') ? getTitleData[i].equipment.toString().replace("TRINA.","") : (title_equipment + '/' + getTitleData[i].equipment.toString().replace("TRINA.",""))
				}
			}

			var title = title_project + title_date + title_serv + title_count + '车+' + title_equipment;
			if (otmHost.indexOf('otms.trinasolar')<0) {
				logmsg("======组件=====" + otmHost);
				title = '【测试】' + title;
			}
			// 4.2、正文
			var getContentSql = "select s.source_location_id,s.dest_location_id,l1.description as l1_description,l2.description as l2_description,count(1) as countt,s.equipment from tri_tm_shipment s left join tri_md_location l1 on l1.id = s.source_location_id left join tri_md_location l2 on l2.id = s.dest_location_id where s.bl_no = '"+ key +"' group by s.source_location_id,s.dest_location_id,l1.description,l2.description,s.equipment";
			var getContentData = $.queryService.jdbcTemplate.queryForList(getContentSql);

	    var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
	    content += "<h4>"+content_serv+"：</h4>"
	    content += "<h4 style='text-indent:2em'>运输托书请查收，请安排车辆：</h4>"
			content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提货地址</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>收货地址</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>车型</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>车辆数</th></tr>"
			for (var i = 0; i < getContentData.length; i++) {
				content = content + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ getContentData[i].l1_description +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ getContentData[i].l2_description +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ getContentData[i].equipment +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ getContentData[i].countt +"</td></tr>";
			}
	    content = content + "</table><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body></html>"
			// 4.3、承运商邮箱检查
			serv_emailList.forEach(function (item) {
				// 检查承运商邮箱是否存在特殊字符
				logmsg("===========item===========" + item);
				if (common.checkSpecialStr(item.toString())) {
					throw '承运商['+ map.carrier_id +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
				}
				emailList.add(item);
			});
			logmsg("===========emailList=====1======" + emailList);
			logmsg("===========emailList.length====1=====" + emailList.length)
			// 4.3.2、抄送人邮箱
			var ccList = common.arrayList();
			if (ccBaseModel.length) {
				for (var i = 0; i < ccBaseModel.length; i++) {
					if (!common.isNullOrEmpty(ccBaseModel[i].des)) {
						ccList.add(ccBaseModel[i].des)
					}
				}
			}
			if(!user_email.get(map.insert_user)){
				var user_email_date = $.queryService.select("user").eq("user_gid",map.insert_user).findAll();
				if (user_email_date.length > 0) {
					if (!common.isNullOrEmpty(user_email_date[0].email)) {
						user_email.put(map.insert_user,user_email_date[0].email)
						ccList.add(user_email_date[0].email)
					}else {
						throw '用户['+ map.insert_user.toString().replace("DEFAULT.","") +']未维护邮箱信息'
					}
				}
			}else {
				ccList.add(user_email.get(map.insert_user))
			}
			logmsg("===========ccList=====1======" + ccList);
			logmsg("===========ccList.length====1=====" + ccList.length)
			// 测试邮箱
			var test_emailList = common.arrayList();
			test_emailList.add('ian.gao@greaconsulting.com')
			logmsg("===========test_emailList=======2====" + test_emailList);
			var test_ccList = common.arrayList();
			// test_ccList.add('897480119@qq.com')
			logmsg("===========test_ccList=======2====" + test_ccList);
			// 4.4、附件名称
			var excelFileName = title_project + key + '.xls';

			//文件存储
		  var UUID = Java.type("java.util.UUID");
		  var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
		  var url_code = fileid+'.xls';
		  var external_code = fileid+'.xls';
		  var filename_code = excelFileName + "=" + url_code;
		  logmsg("=========code=========" + url_code)
		  logmsg("=========filename_code=========" + filename_code)
			var map =common.hashMap();
		  map.put("code",url_code);
		  map.put("data",excelOutstream.toByteArray());
		  $.queryService.insert("document_storage",map);
		  logmsg("=========map========" + map)
		  var document1 =common.hashMap();
		  document1.put("code",url_code);
		  document1.put("external_code",external_code);
		  document1.put("filename",excelFileName);
		  // document1.put("mime",contentType);
		  document1.put("size",excelOutstream.toByteArray().length);
		  $.queryService.insert("document",document1);
		  logmsg("=========document1========" + document1);
			var fileCodeList = common.arrayList();
			fileCodeList.add(url_code);

			// 5、发送邮件
			//测试
			var email_code = "eu_email_account";// 邮件发送配置
			messageEmailService.send(title, content, test_emailList, fileCodeList, "eu_email_account");//标题、内容、收件人、附件、消息配置代码
			//正式
			// emailList.addAll(ccList)
			// messageEmailService.send(title, content, emailList, fileCodeList, "eu_email_account");//标题、内容、收件人、附件、消息配置代码
		}
	}
	// 6、更新委托书发送数据
	queryService.createUpdate("tm_shipment").in("bl_no",bl_no_list)
								.set("send_meandate_user",$.userName)
								.set("send_email_date",common.now())
								.set("log_email","Y")
								.update();
	queryService.createUpdate("tm_settlement").in("bl_no",bl_no_list)
								.set("send_meandate_user",$.userName)
								.set("send_email_date",common.now())
								.set("log_email","Y")
								.update();
	for (var i = 0; i < bl_no_list.length; i++) {
		queryService.createUpdate("tm_shipment").eq("bl_no",bl_no_list[i])
									.set("serv_email",serv_email_by_bl_no.get(bl_no_list[i]).toString())
									.update();
		queryService.createUpdate("tm_settlement").eq("bl_no",bl_no_list[i])
									.set("serv_email",serv_email_by_bl_no.get(bl_no_list[i]).toString())
									.update();
	}

	$.documentService.remove(url_code);
	logmsg("========sendTmTbuInlandMeandate=====end====")
	response.code = 'none';
	response.message = '发送成功'
}


// 删除国内支架委托书发送邮件
actions.deleteTmTbuInlandMeandate = function($,namespace, request, response) {
	logmsg("========deleteTmTbuInlandMeandate====start====")
	var rows = request.body.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = $.getQueryService();
	var reportService =$.getReportService();
	// var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");

	// 1、循环勾选的运单list，按照bl_no分组，并记录之前的承运商收件人
	var map_group_bl_no = common.hashMap();
	var map_xid_group_bl_no = common.hashMap();
	var map_project_group_bl_no = common.hashMap();
	var serv_email_map = common.hashMap();
	var user_email = common.hashMap();
	for (var i = 0; i < rows.length; i++) {
		if (common.isNullOrEmpty(rows[i].serv_email) || common.isNullOrEmpty(rows[i].send_email_date)) {
			throw '运单['+ rows[i].shipment_no +']未发送委托书，无法删除发送记录'
		}

		if (!map_group_bl_no.get(rows[i].bl_no)) {
			var bs_gid_list = common.arrayList();
			bs_gid_list.add(rows[i].id)
			var bs_xid_list = common.arrayList();
			bs_xid_list.add(rows[i].shipment_no)
			map_group_bl_no.put(rows[i].bl_no,bs_gid_list);
			map_xid_group_bl_no.put(rows[i].bl_no,bs_xid_list);
			map_project_group_bl_no.put(rows[i].bl_no,rows[i].project_id);
		}else {
			map_group_bl_no.get(rows[i].bl_no).add(rows[i].id)
			map_xid_group_bl_no.get(rows[i].bl_no).add(rows[i].shipment_no)
		}

		if (!serv_email_map.get(rows[i].bl_no)) {
			serv_email_map.put(rows[i].bl_no,rows[i].serv_email.toString().split(','));
		}
	}

	// 2、循环分组map，分别处理，发送邮件
	var ccBaseModel = $.queryService.select("md_base_data").isNull("is_active").eq("query_type","TBU_INLAND_EMAIL").findAll();
	for (var key in map_group_bl_no) {
		var emailList = common.arrayList();	//收件人
		var emailCCList = common.arrayList();	//抄送人
		var bs_gid_list = map_group_bl_no.get(key);
		var bs_xid_list = map_xid_group_bl_no.get(key);
		var serv_emailList = serv_email_map.get(key);
		// 2.0、查询邮件信息数据
		var bs_no_str = '';
		for (var i = 0; i < bs_xid_list.length; i++) {
			bs_no_str = (bs_no_str == '') ? ("'" + bs_xid_list[i] + "'") : (bs_no_str + ",'" + bs_xid_list[i] + "'");
		}
		var select_sql = "select min(s.project_id) as project_id, min(s.local_etd)+1/3 as local_etd, min(carrier_id) as carrier_id ,min(carrier) as carrier ,s.equipment,count(1) as countt,s.source_location_id,s.dest_location_id,l1.description as l1_description,l2.description as l2_description, min(s.insert_user) as insert_user from tri_tm_shipment s left join tri_md_location l1 on l1.id = s.source_location_id left join tri_md_location l2 on l2.id = s.dest_location_id where s.shipment_no in ("+ bs_no_str +") group by s.equipment,s.source_location_id,s.dest_location_id,l1.description,l2.description";
		var email_data = $.queryService.jdbcTemplate.queryForList(select_sql);
		// 2.1、将运单的委托书发送时间、物流邮件标记更新为空和N
		queryService.createUpdate("tm_shipment").in("shipment_no",bs_xid_list)
									.set("send_email_date",null)
									.set("send_meandate_user",null)
									.set("serv_email",null)
									.set("log_email","N")
									.update();
		queryService.createUpdate("tm_settlement").in("shipment_no",bs_xid_list)
									.set("send_email_date",null)
									.set("send_meandate_user",null)
									.set("serv_email",null)
									.set("log_email","N")
									.update();
		var bs_check_list = queryService.select("tm_shipment").eq("bl_no",key).eq("log_email","Y").findAll();

		// 2.2、发送提醒邮件
		// 2.2.1、主题
		// 邮件主题：XX项目+提货日期+货代（最好是货代简称标识）+ 几车+车型
		var title_project = common.isNullOrEmpty(email_data[0].project_id) ? '' : (email_data[0].project_id + '+');
		var title_date = common.isNullOrEmpty(email_data[0].local_etd) ? '' : (new Date(email_data[0].local_etd).toLocaleDateString() + '+');
		var title_serv = common.isNullOrEmpty(email_data[0].carrier) ? '' : (email_data[0].carrier + '+');
		var content_serv = common.isNullOrEmpty(email_data[0].carrier) ? '货代' : (email_data[0].carrier);
		var title_count = 0;
		var title_equipment = '';
		if (email_data.length > 0) {
			for (var i = 0; i < email_data.length; i++) {
				title_count = title_count + email_data[i].countt;
				title_equipment = (title_equipment == '') ? email_data[i].equipment : (title_equipment + '/' + email_data[i].equipment)
			}
		}

		var title = title_project + title_date + title_serv + title_count + '车+' + title_equipment;
		if (otmHost.indexOf('otms.trinasolar')<0) {
			logmsg("======组件=====" + otmHost);
			title = '【测试】' + title;
		}
		if (bs_check_list.length <= 0) {
			title = title + '(取消全部运输任务)';
		}else {
			title = title + "(取消部分运输任务)"
		}
		// 2.2.2、正文
		var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
		content += "<h4>"+content_serv+"：</h4>"
		content += "<h4 style='text-indent:2em'>本次取消的运输任务，请勿安排车辆：</h4>"
		content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='0.5px' solid #000000 style='border-collapse:collapse'><tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提货地址</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>收货地址</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>车型</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>车辆数</th></tr>"
		for (var i = 0; i < email_data.length; i++) {
			content = content + "<tr style='background:#fff;border-bottom:solid 0.5px #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ email_data[i].l1_description +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ email_data[i].l2_description +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ email_data[i].equipment +"</td><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ email_data[i].countt +"</td></tr>";
		}
		content = content + "</table><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body></html>"

		serv_emailList.forEach(function (item) {
			// 检查承运商邮箱是否存在特殊字符
			logmsg("===========item===========" + item);
			if (common.checkSpecialStr(item.toString())) {
				throw '承运商['+ list[0].carrier_id +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
			}
			emailList.add(item);
		});
		logmsg("===========emailList=====1======" + emailList);
		logmsg("===========emailList.length====1=====" + emailList.length)
		var ccList = common.arrayList();
		if (ccBaseModel.length) {
			for (var i = 0; i < ccBaseModel.length; i++) {
				if (!common.isNullOrEmpty(ccBaseModel[i].des)) {
					ccList.add(ccBaseModel[i].des)
				}
			}
		}
		if(!user_email.get(email_data[0].insert_user)){
			var user_email_date = $.queryService.select("user").eq("user_gid",email_data[0].insert_user).findAll();
				if (user_email_date.length > 0) {
					if (!common.isNullOrEmpty(user_email_date[0].email)) {
						user_email.put(email_data[0].insert_user,user_email_date[0].email)
						ccList.add(user_email_date[0].email)
					}else {
						throw '用户['+ email_data[0].insert_user.toString().replace("DEFAULT.","") +']未维护邮箱信息'
					}
				}
		}else {
			ccList.add(user_email.get(email_data[0].insert_user))
		}
		logmsg("===========ccList=====1======" + ccList);
		logmsg("===========ccList.length====1=====" + ccList.length)
		// 测试邮箱
		var test_emailList = common.arrayList();
		test_emailList.add('ian.gao@greaconsulting.com')
		logmsg("===========test_emailList=======2====" + test_emailList);


		var email_code = "eu_email_account";// 邮件发送配置
		messageEmailService.send(title, content, test_emailList, null, "eu_email_account");//标题、内容、收件人、附件、消息配置代码
		//正式
		// emailList.addAll(ccList)
		// messageEmailService.send(title, content, emailList, null, "eu_email_account");//标题、内容、收件人、附件、消息配置代码
		//正式-弃用
		// common.sendEmailWithOutFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, ccList, title, content);
	}

	logmsg("========deleteTmTbuInlandMeandate=====end=====")
	response.code = 'none';
	response.message = '删除成功'
}
