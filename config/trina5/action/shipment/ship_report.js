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
logmsg("===========getTmTbuInlandZhijiaMeandate=========");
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
  var zhijiaHeadDataSql = "SELECT BS.BL_NO AS BL_NO, TO_CHAR(MIN(BS.early_pickup_date) + 1/3,'YYYY-mm-dd') AS PICKUP_DATE, SUM(BS.pallets) AS PACKING_NUM, SUM(BS.weight) as TOTAL_WEIGHT, SUM(BS.volume) as TOTAL_VOLUME FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO IN ("+ blNoStr +") and bs.execute_bu = 'TBU' and bs.complete_status <> 'CLOSED' GROUP BY BS.BL_NO";
  zhijiaHeadData = queryService.jdbcTemplate.queryForList(zhijiaHeadDataSql);
  logmsg("====zhijiaHeadData==1==" + zhijiaHeadData);
  for (var i = 0; i < zhijiaHeadData.length; i++) {
		zhijiaHeadData[i].PACKING_NUM = common.isNullOrEmpty(zhijiaHeadData[i].PACKING_NUM) ? '' : zhijiaHeadData[i].PACKING_NUM.toString();
    zhijiaHeadData[i].TOTAL_WEIGHT = common.isNullOrEmpty(zhijiaHeadData[i].TOTAL_WEIGHT) ? new BigDecimal(0) : zhijiaHeadData[i].TOTAL_WEIGHT;
		zhijiaHeadData[i].TOTAL_VOLUME = common.isNullOrEmpty(zhijiaHeadData[i].TOTAL_VOLUME) ? new BigDecimal(0) : zhijiaHeadData[i].TOTAL_VOLUME;
		zhijiaHeadData[i].REMARK = '';

    var sourLocListSql = "select loc1.id,loc1.description from tri_tm_shipment bs left join tri_md_location loc1 on loc1.id = bs.source_location_id where bs.bl_no = '"+ zhijiaHeadData[i].bl_no +"' and bs.execute_bu = 'TBU' and bs.complete_status <> 'CLOSED' group by loc1.id,loc1.description";
    var sourLocList = queryService.jdbcTemplate.queryForList(sourLocListSql);
		var destLocListSql = "select loc2.id,loc2.description from tri_tm_shipment bs left join tri_md_location loc2 on loc2.id = bs.dest_location_id where bs.bl_no = '"+ zhijiaHeadData[i].bl_no +"' and bs.execute_bu = 'TBU' and bs.complete_status <> 'CLOSED' group by loc2.id,loc2.description";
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
          var sour_linkman = common.isNullOrEmpty(sourContactList[j].name) ? '' : sourContactList[j].name;
          var sour_tel = common.isNullOrEmpty(sourContactList[j].phone) ? '' : sourContactList[j].phone;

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
          var dest_linkman = common.isNullOrEmpty(destContactList[j].name) ? '' : destContactList[j].name;
          var dest_tel = common.isNullOrEmpty(destContactList[j].phone) ? '' : destContactList[j].phone;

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
		var itemDataSql = "select t.* from (select item.product_name as GOODS_NAME,max(item.shipment_line_id) as GROUP_BY,count(item.id) as PACKING_NUM,max(item.gross_weight) as PACKING_WEIGHT,max(line.volume) as PACKING_VOLUME,max(line.length) as PACKING_LENGTH,max(line.width) as PACKING_WIDTH,max(line.height) as PACKING_HEIGHT,max(line.specification) as PACKING_UNIT from tri_tm_shipment_item item left join tri_tm_shipment_line line on item.shipment_line_id = line.id left join tri_tm_shipment ship on ship.id = item.shipment_id where ship.bl_no = '"+ key +"' and ship.execute_bu = 'TBU' and ship.complete_status <> 'CLOSED' group by item.product_name) t order by GROUP_BY";
		var zhijiaLineData = queryService.jdbcTemplate.queryForList(itemDataSql);
		if (zhijiaLineData.length <= 0) {
			itemDataSql = "select bs.item_goods as GOODS_NAME,sum(bs.pallets) as PACKING_NUM, max(bs.weight_per_pallets) as PACKING_WEIGHT, max(bs.volume_per_pallets) as PACKING_VOLUME, max(bs.lwh_per_pallets) as PACKING_UNIT from tri_tm_shipment bs where bs.bl_no = '"+ key +"' and bs.execute_bu = 'TBU' and bs.complete_status <> 'CLOSED' group by bs.item_goods";
			zhijiaLineData = queryService.jdbcTemplate.queryForList(itemDataSql);
		}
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

			var lwh_per_pallets = zhijiaLineData[i].PACKING_UNIT;
			if (!common.isNullOrEmpty(lwh_per_pallets)) {
				var lwh_per_pallets_list = lwh_per_pallets.toString().split('*');
				if (lwh_per_pallets_list.length <= 1) {
					lwh_per_pallets_list = lwh_per_pallets.toString().split('X');
				}
				if (lwh_per_pallets_list.length == 3) {
					zhijiaLineData[i].PACKING_LENGTH = lwh_per_pallets_list[0];
					zhijiaLineData[i].PACKING_WIDTH = lwh_per_pallets_list[1];
					zhijiaLineData[i].PACKING_HEIGHT = lwh_per_pallets_list[2];
				}
			}

      zhijiaLineData[i].PACKING_LENGTH = common.isNullOrEmpty(zhijiaLineData[i].PACKING_LENGTH) ? '' : zhijiaLineData[i].PACKING_LENGTH.toString();
      zhijiaLineData[i].PACKING_WIDTH = common.isNullOrEmpty(zhijiaLineData[i].PACKING_WIDTH) ? '' : zhijiaLineData[i].PACKING_WIDTH.toString();
      zhijiaLineData[i].PACKING_HEIGHT = common.isNullOrEmpty(zhijiaLineData[i].PACKING_HEIGHT) ? '' : zhijiaLineData[i].PACKING_HEIGHT.toString();
		}
	  logmsg("====zhijiaLineData==222==" + zhijiaLineData);
    var zhijiaLineDataSource = new ListMapDataSource(zhijiaLineData);
    zhijiaLineMap.put(key, zhijiaLineDataSource);

    var zhijiaShipLineDataSql = "SELECT BS.shipment_no AS SHIPMENT_XID, BS.equipment AS VEHICLE_TYPE, BS.truck_no AS PLATE_NO, BS.driver_name AS DRIVER_NO, BS.driver_tel AS MOBILE_NO, BS.order_remark AS OTHER_REMARK, BS.pallets as PALLET_NUM FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO = '"+ key +"' and bs.execute_bu = 'TBU' and bs.complete_status <> 'CLOSED'";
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

// 支架-国内支架委托书发送邮件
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
		var check_bs_senddate_sql = "select count(1) as countt from tri_tm_shipment where bl_no = '"+ key +"' and (send_email_date is null or serv_email is null) and execute_bu = 'TBU' and complete_status <> 'CLOSED'";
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
			var title_date = common.isNullOrEmpty(map.early_pickup_date) ? '' : (new Date(map.early_pickup_date).toLocaleDateString() + '+');
			var title_serv = common.isNullOrEmpty(map.carrier) ? '' : (map.carrier + '+');
			var content_serv = common.isNullOrEmpty(map.carrier) ? '货代' : map.carrier;
			var getTitleSql = "select equipment,count(1) as countt from tri_tm_shipment where bl_no = '"+ key +"' and execute_bu = 'TBU' and complete_status <> 'CLOSED' group by equipment";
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
			var getContentSql = "select s.source_location_id,s.dest_location_id,l1.description as l1_description,l2.description as l2_description,count(1) as countt,s.equipment from tri_tm_shipment s left join tri_md_location l1 on l1.id = s.source_location_id left join tri_md_location l2 on l2.id = s.dest_location_id where s.bl_no = '"+ key +"' and s.execute_bu = 'TBU' and s.complete_status <> 'CLOSED' group by s.source_location_id,s.dest_location_id,l1.description,l2.description,s.equipment";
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
			test_emailList.add('ian.gao@logwirecloud.com')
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
			var documentMap =common.hashMap();
		  documentMap.put("code",url_code);
		  documentMap.put("data",excelOutstream.toByteArray());
		  $.queryService.insert("document_storage",documentMap);
		  logmsg("=========documentMap========" + documentMap)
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
			if (otmHost.indexOf('otms.trinasolar')<0) {
				// 测试
				// 测试邮箱
				var test_emailList = common.arrayList();
				test_emailList.add('ian.gao@logwirecloud.com')
				logmsg("===========test_emailList=======2====" + test_emailList);
				var test_ccList = common.arrayList();
				test_ccList.add('897480119@qq.com')
				logmsg("===========test_ccList=======2====" + test_ccList);
				messageEmailService.send(title, content, test_emailList, test_ccList, fileCodeList, "eu_email_account");
			}else {
				//正式
				messageEmailService.send(title, content, emailList, ccList, fileCodeList, "eu_email_account")
			}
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

// 支架-删除国内支架委托书发送邮件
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
		var select_sql = "select min(s.project_id) as project_id, min(s.early_pickup_date)+1/3 as early_pickup_date, min(carrier_id) as carrier_id ,min(carrier) as carrier ,s.equipment,count(1) as countt,s.source_location_id,s.dest_location_id,l1.description as l1_description,l2.description as l2_description, min(s.insert_user) as insert_user from tri_tm_shipment s left join tri_md_location l1 on l1.id = s.source_location_id left join tri_md_location l2 on l2.id = s.dest_location_id where s.shipment_no in ("+ bs_no_str +") group by s.equipment,s.source_location_id,s.dest_location_id,l1.description,l2.description";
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
		var title_date = common.isNullOrEmpty(email_data[0].early_pickup_date) ? '' : (new Date(email_data[0].early_pickup_date).toLocaleDateString() + '+');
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


		// 发送邮件
		if (otmHost.indexOf('otms.trinasolar')<0) {
			// 测试
			// 测试邮箱
			var test_emailList = common.arrayList();
			test_emailList.add('ian.gao@logwirecloud.com')
			logmsg("===========test_emailList=======2====" + test_emailList);
			var test_ccList = common.arrayList();
			test_ccList.add('897480119@qq.com')
			logmsg("===========test_ccList=======2====" + test_ccList);
			messageEmailService.sendNoAtt(title, content, test_emailList, test_ccList, "eu_email_account")
		}else {
			// 正式
			messageEmailService.sendNoAtt(title, content, emailList, ccList, "eu_email_account")
		}
		//正式-弃用
		// common.sendEmailWithOutFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, ccList, title, content);
	}

	logmsg("========deleteTmTbuInlandMeandate=====end=====")
	response.code = 'none';
	response.message = '删除成功'
}



// 组件-国内委托书-预览/下载/打印
reports.tmCmbuInlandMeandate = function (actionContext, actionData) {
	var rows = actionData.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = actionContext.getQueryService();
	var reportService =actionContext.getReportService();

	logmsg("====rows[0].order_type====" + rows[0].order_type);
	// var shipmentLineData = queryService.select("tm_shipment_line").eq("shipment_id",rows[0].id).findAll();
	// var flag = true;
	// if (shipmentLineData.length > 0 && !common.isNullOrEmpty(shipmentLineData[0].shipping_advice_line_id)) {
	// 	flag = false;//非订单导入
	// }

	//250424 gaoyang 需要判断本次选择的运单是否为历史导入、现导入、前端正常发放调度、前端正常发放但使用按托调度的情况
	var map_group_attribute12 = common.hashMap();
	for (var i = 0; i < rows.length; i++) {
		if (!map_group_attribute12.get(rows[i].bl_no)) {
			map_group_attribute12.put(rows[i].bl_no,rows[i]);
		}
	}

	//分提单获取信息
	var inlandMeandateHeadData = common.arrayList();
	var inlandMeandateLineData = common.hashMap();

	for (var key in map_group_attribute12) {
		var map = map_group_attribute12.get(key);
		var list = common.arrayList();
		list.add(map);

		var isCarrierBulkPlan = false;	//是否按托调度运单
		var isSpData = false;	//是否前端放货运单
		var isTms4InputData = false;	//是否历史导入运单
		var isTms5InputData = false;	//是否现导入运单
		if (rows[0].dispatch_type == 'carrier') {
			//按托调度-无需关注是否前端放货
			isCarrierBulkPlan = true;
		}
		var shipmentLineSql = "select sum(case when t.count1 <> t.count2 then 1 else 0 end) as sum1, sum(count3) as sum2, t.data_source as data_source from (select bs.shipment_no, count(bs.shipment_no) as count1, count(bsl.shipment_no) as count2, count(bsl.shipping_advice_line_no) as count3, max(bs.data_source) as data_source from tri_tm_shipment bs left join tri_tm_shipment_line bsl on bsl.shipment_id = bs.id and bsl.scp_deleted <> 'Y' where bs.bl_no = '"+ key +"' group by bs.shipment_no) t group by t.data_source"
		logmsg("============shipmentLineSql=============" + shipmentLineSql);
		var shipmentLineCehckData = queryService.jdbcTemplate.queryForList(shipmentLineSql);
		var sum1 = shipmentLineCehckData[0].sum1;
		var sum2 = shipmentLineCehckData[0].sum2;
		var data_source = shipmentLineCehckData[0].data_source;
		logmsg("============shipmentLineCehckData=============" + shipmentLineCehckData);
		logmsg("============sum1=============" + sum1);
		logmsg("============sum2=============" + sum2);
		if (sum2 > 0) {
			isSpData = true;
		}else {
			if (sum1 > 0) {
				isTms5InputData = true;
			}else {
				isTms4InputData = true;
			}
		}
		logmsg("===========isCarrierBulkPlan========" + isCarrierBulkPlan);
		logmsg("===========isSpData========" + isSpData);
		logmsg("===========isTms4InputData========" + isTms4InputData);
		logmsg("===========isTms5InputData========" + isTms5InputData);
		if (data_source == 'BPM') {
			var inlandLiaojianMeandateData = common.getTmInlandLiaojianMeandateScp(queryService,reportService,list, isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
			inlandMeandateHeadData.addAll(inlandLiaojianMeandateData.get("liaojianHeadData"));
			inlandMeandateLineData.put("inland_liaojian_shipline", inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_shipline"));
			inlandMeandateLineData.put("inland_liaojian_line", inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_line"));
			var inland_liaojian_shipline_data = inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_shipline_data");
			var inland_liaojian_line_data = inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_line_data");
			if (!inlandMeandateLineData.get("inland_liaojian_shipline_data")) {
				var map = common.hashMap();
				inlandMeandateLineData.put("inland_liaojian_shipline_data", map)
			}
			if (!inlandMeandateLineData.get("inland_liaojian_line_data")) {
				var map = common.hashMap();
				inlandMeandateLineData.put("inland_liaojian_line_data", map)
			}
			for (var variable in inland_liaojian_shipline_data) {
				inlandMeandateLineData.get("inland_liaojian_shipline_data").put(variable, inland_liaojian_shipline_data.get(variable))
			}
			for (var variable in inland_liaojian_line_data) {
				inlandMeandateLineData.get("inland_liaojian_line_data").put(variable, inland_liaojian_line_data.get(variable))
			}
		}else if (rows[0].order_type == '国内组件' && rows[0].business_type != '杂项业务' && rows[0].business_type != '调拨业务') {
			var inlandZujianMeandateData = common.hashMap();
			if (!isSpData || isCarrierBulkPlan) {
				//非前端放货 或 按托盘调度的使用非SCP方法
				var inlandZujianMeandateData = common.getTmInlandZujianMeandate(queryService,reportService,list, isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
			}else {
				var inlandZujianMeandateData = common.getTmInlandZujianMeandateScp(queryService,reportService,list, isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
			}
			inlandMeandateHeadData.addAll(inlandZujianMeandateData.get("zujianHeadData"));
			inlandMeandateLineData.put("inland_zujian_shipline", inlandZujianMeandateData.get("zujianParas").get("inland_zujian_shipline"));
			inlandMeandateLineData.put("inland_zujian_line", inlandZujianMeandateData.get("zujianParas").get("inland_zujian_line"));
			var inland_zujian_shipline_data = inlandZujianMeandateData.get("zujianParas").get("inland_zujian_shipline_data");
			var inland_zujian_line_data = inlandZujianMeandateData.get("zujianParas").get("inland_zujian_line_data");
			if (!inlandMeandateLineData.get("inland_zujian_shipline_data")) {
				var map = common.hashMap();
				inlandMeandateLineData.put("inland_zujian_shipline_data", map)
			}
			if (!inlandMeandateLineData.get("inland_zujian_line_data")) {
				var map = common.hashMap();
				inlandMeandateLineData.put("inland_zujian_line_data", map)
			}
			for (var variable in inland_zujian_shipline_data) {
				inlandMeandateLineData.get("inland_zujian_shipline_data").put(variable, inland_zujian_shipline_data.get(variable))
			}
			for (var variable in inland_zujian_line_data) {
				inlandMeandateLineData.get("inland_zujian_line_data").put(variable, inland_zujian_line_data.get(variable))
			}
			// return new ReportData("inland_zujian1", inlandZujianMeandateData.get("zujianHeadData"), inlandZujianMeandateData.get("zujianParas"));
		}else {
			var inlandLiaojianMeandateData = common.hashMap();
			if (!isSpData || isCarrierBulkPlan) {
				//非前端放货 或 按托盘调度的使用非SCP方法
				var inlandLiaojianMeandateData = common.getTmInlandLiaojianMeandate(queryService,reportService,list, isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
			}else {
				var inlandLiaojianMeandateData = common.getTmInlandLiaojianMeandateScp(queryService,reportService,list, isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
			}
			inlandMeandateHeadData.addAll(inlandLiaojianMeandateData.get("liaojianHeadData"));
			inlandMeandateLineData.put("inland_liaojian_shipline", inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_shipline"));
			inlandMeandateLineData.put("inland_liaojian_line", inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_line"));
			var inland_liaojian_shipline_data = inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_shipline_data");
			var inland_liaojian_line_data = inlandLiaojianMeandateData.get("liaojianParas").get("inland_liaojian_line_data");
			if (!inlandMeandateLineData.get("inland_liaojian_shipline_data")) {
				var map = common.hashMap();
				inlandMeandateLineData.put("inland_liaojian_shipline_data", map)
			}
			if (!inlandMeandateLineData.get("inland_liaojian_line_data")) {
				var map = common.hashMap();
				inlandMeandateLineData.put("inland_liaojian_line_data", map)
			}
			for (var variable in inland_liaojian_shipline_data) {
				inlandMeandateLineData.get("inland_liaojian_shipline_data").put(variable, inland_liaojian_shipline_data.get(variable))
			}
			for (var variable in inland_liaojian_line_data) {
				inlandMeandateLineData.get("inland_liaojian_line_data").put(variable, inland_liaojian_line_data.get(variable))
			}
			// return new ReportData("inland_liaojian1", inlandLiaojianMeandateData.get("liaojianHeadData"), inlandLiaojianMeandateData.get("liaojianParas"));
		}
	}

	logmsg("=========inlandMeandateHeadData========" + inlandMeandateHeadData);
	logmsg("=========inlandMeandateLineData========" + inlandMeandateLineData);
	if (!common.isNullOrEmpty(inlandMeandateHeadData)) {
		if (data_source == 'BPM') {
			return new ReportData("inland_liaojian1", inlandMeandateHeadData, inlandMeandateLineData);
		}else if (rows[0].order_type == '国内组件' && rows[0].business_type != '杂项业务' && rows[0].business_type != '调拨业务') {
			return new ReportData("inland_zujian1", inlandMeandateHeadData, inlandMeandateLineData);
		}else {
			return new ReportData("inland_liaojian1", inlandMeandateHeadData, inlandMeandateLineData);
		}
	}
}

// 组件-国内委托书发送邮件
actions.sendTmCmbuInlandMeandate = function($,namespace, request, response) {

  logmsg("========sendTmCmbuInlandMeandate=======")
	var rows = request.body.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = $.getQueryService();
	var reportService =$.getReportService();
	// var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
	var serv_email_map = common.hashMap();
	var serv_email_by_bl_no = common.hashMap();

	// 1、根据勾选的运单按提单号分组-attribute12，再分别查询运单号
	// shipment_gid,shipment_xid,attribute12,parcel_zone,attribute1,order_base_gid,servprov_gid,attribute6
	var map_group_attribute12 = common.hashMap();
	var bl_no_list = common.arrayList();
	for (var i = 0; i < rows.length; i++) {
		if (!map_group_attribute12.get(rows[i].bl_no)) {
			map_group_attribute12.put(rows[i].bl_no,rows[i]);
		}
		bl_no_list.add(rows[i].bl_no);
	}
	// 2、分别调用发送委托书功能
	for (var key in map_group_attribute12) {
		var map = map_group_attribute12.get(key);
		var list = common.arrayList();
		list.add(map);
		var emailList = common.arrayList();
		// 2.1、校验是否已发送委托书
		var check_list = $.queryService.select("tm_meandate_log").eq("bl_no",key).eq("is_active",'1').findAll();
		if (check_list.size() > 0) {
			// 230511 gaoyang 增加校验是否全部运单都发送，不是全部，则发送，是全部则报错
			var check_bs_senddate_sql = "select count(1) as countt from tri_tm_shipment where bl_no = '"+ key +"' and send_email_date is null";
			logmsg("========check_bs_senddate_sql========" + check_bs_senddate_sql);
			var check_bs_senddate = $.queryService.jdbcTemplate.queryForList(check_bs_senddate_sql);
			logmsg("========check_bs_senddate========" + check_bs_senddate);
			if (common.isNullOrEmpty(check_bs_senddate[0].countt) || check_bs_senddate[0].countt <= 0) {
				throw '提单['+ key +']已于['+ check_list[0].send_email_date +']发送委托书，不能重复发送'
			}
		}
		// 2.2、查询供应商邮箱并校验
		if (common.isNullOrEmpty(map.carrier_id)) {
			throw '运输计划['+ map.shipment_no +']承运商不能为空'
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
			// var serv_emailList = serv_email_map.get(map.carrier_id);
			var emails = serv_email_map.get(map.carrier_id);
			var serv_emailList = emails.toString().split(',');
			serv_email_by_bl_no.put(key,emails);
			logmsg("========serv_email_by_bl_no====111====" + serv_email_by_bl_no);
			// 2.2.2、校验数据来源：发货通知？订单导入？
			// var shipmentLineData = queryService.select("tm_shipment_line").eq("shipment_id",rows[0].id).findAll();
			// var check_scp = false;
			// if (shipmentLineData.length > 0 && !common.isNullOrEmpty(shipmentLineData[0].shipping_advice_line_id)) {
			// 	check_scp = true;//非订单导入
			// }
			//250424 gaoyang 需要判断本次选择的运单是否为历史导入、现导入、前端正常发放调度、前端正常发放但使用按托调度的情况
			var isCarrierBulkPlan = false;	//是否按托调度运单
			var isSpData = false;	//是否前端放货运单
			var isTms4InputData = false;	//是否历史导入运单
			var isTms5InputData = false;	//是否现导入运单
			if (list[0].dispatch_type == 'carrier') {
				//按托调度-无需关注是否前端放货
				isCarrierBulkPlan = true;
			}
			var shipmentLineSql = "select sum(case when t.count1 <> t.count2 then 1 else 0 end) as sum1, sum(count3) as sum2, t.data_source as data_source from (select bs.shipment_no, count(bs.shipment_no) as count1, count(bsl.shipment_no) as count2, count(bsl.shipping_advice_line_no) as count3, max(bs.data_source) as data_source from tri_tm_shipment bs left join tri_tm_shipment_line bsl on bsl.shipment_id = bs.id and bsl.scp_deleted <> 'Y' where bs.bl_no = '"+ list[0].bl_no +"' group by bs.shipment_no) t group by t.data_source"
			// var shipmentLineSql = "select sum(case when t.count1 <> t.count2 then 1 else 0 end) as sum1, sum(count3) as sum2 from (select bs.shipment_no, count(bs.shipment_no) as count1, count(bsl.shipment_no) as count2, count(bsl.shipping_advice_line_no) as count3 from tri_tm_shipment bs left join tri_tm_shipment_line bsl on bsl.shipment_id = bs.id and bsl.scp_deleted <> 'Y' where bs.bl_no = '"+ list[0].bl_no +"' group by bs.shipment_no) t"
			logmsg("============shipmentLineSql=============" + shipmentLineSql);
			var shipmentLineCehckData = $.queryService.jdbcTemplate.queryForList(shipmentLineSql);
			var sum1 = shipmentLineCehckData[0].sum1;
			var sum2 = shipmentLineCehckData[0].sum2;
			var data_source = shipmentLineCehckData[0].data_source;
			logmsg("============shipmentLineCehckData=============" + shipmentLineCehckData);
			logmsg("============sum1=============" + sum1);
			logmsg("============sum2=============" + sum2);
			if (sum2 > 0) {
				isSpData = true;
			}else {
				if (sum1 > 0) {
					isTms5InputData = true;
				}else {
					isTms4InputData = true;
				}
			}
			// 3、区分国内组件、国内料件，使用不同的公共发放
			if (data_source == 'BPM') {
				inlandLiaojianMeandateData = common.getTmInlandLiaojianMeandateScp(queryService,reportService,list,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
				var reportData = new ReportData("inland_liaojian1", inlandLiaojianMeandateData.get("liaojianHeadData"), inlandLiaojianMeandateData.get("liaojianParas"));

				// 本地地址
				// var jrxml = "E:/project/TRINA-4/project/Trina4/logwire-code/report/inland_liaojian.jrxml";
				// 测试地址
				var jrxml = "/u01/grea/logwire/projects/report/inland_liaojian1.jrxml";
				var jasperDesign = JRXmlLoader.load(jrxml);
				var jasperReport = JasperCompileManager.compileReport(jasperDesign);
				var mainData = reportData.getMainData();

				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandLiaojianMeandateData.get("liaojianParas"), new ListMapDataSource(mainData));

				var excelExporter = new JRXlsExporter();
				var excelOutstream = new ByteArrayOutputStream();
				excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
				excelExporter.exportReport();
				// 附件名称
				var excelFileName = (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息.xls';
				//文件存储
			  var UUID = Java.type("java.util.UUID");
			  var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
			  var url_code = fileid+'.xls';
			  var external_code = fileid+'.xls';
			  var filename_code = excelFileName + "=" + url_code;
			  logmsg("=========code=========" + url_code)
			  logmsg("=========filename_code=========" + filename_code)
				var documentMap =common.hashMap();
			  documentMap.put("code",url_code);
			  documentMap.put("data",excelOutstream.toByteArray());
			  $.queryService.insert("document_storage",documentMap);
			  logmsg("=========documentMap========" + documentMap)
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

				var title = (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息';
				var content = "您好！您有以下委托书，请及时处理(处理地址:https://otms.trinasolar.com/)：\n\t"
				serv_emailList.forEach(function (item) {
					// 检查承运商邮箱是否存在特殊字符
					logmsg("===========item===========" + item);
					if (common.checkSpecialStr(item.toString())) {
						throw '承运商['+ list[0].carrier +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
					}
					emailList.add(item);
				});
				if (otmHost.indexOf('otms.trinasolar')<0) {
					logmsg("======料件=====" + otmHost);
					// title="委托书提醒邮件(测试)";
					title = '【测试】' + (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息';
					// emailList = testMail4Liaojian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length)
				// emailList.addAll(serv_emailList)

				// common.sendMeandateEmailWithExcel($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, excelOutstream);
				// 发送邮件
				if (otmHost.indexOf('otms.trinasolar')<0) {
					// 测试
					// 测试邮箱
					var test_emailList = common.arrayList();
					test_emailList.add('ian.gao@logwirecloud.com')
					logmsg("===========test_emailList=======2====" + test_emailList);
					var test_ccList = common.arrayList();
					test_ccList.add('897480119@qq.com')
					logmsg("===========test_ccList=======2====" + test_ccList);
					messageEmailService.send(title, content, test_emailList, test_ccList, fileCodeList, "eu_email_account");
				}else {
					//正式
					var ccList = common.arrayList();
					messageEmailService.send(title, content, emailList, ccList, fileCodeList, "eu_email_account")
				}
			}else if (map.order_type == '国内组件' && map.business_type != '杂项业务' && map.business_type != '调拨业务') {
				// 3.1、国内组件
				var inlandZujianMeandateData = common.hashMap();
				if (!isSpData || isCarrierBulkPlan) {
					//非前端放货 或 按托盘调度的使用非SCP方法
					inlandZujianMeandateData = common.getTmInlandZujianMeandate(queryService,reportService,list,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
				}else {
					inlandZujianMeandateData = common.getTmInlandZujianMeandateScp(queryService,reportService,list,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
				}
				var reportData = new ReportData("inland_zujian1", inlandZujianMeandateData.get("zujianHeadData"), inlandZujianMeandateData.get("zujianParas"));

				// 本地地址
				// var jrxml = "E:/project/TRINA-4/project/Trina4/logwire-code/report/inland_zujian1.jrxml";
				// 测试地址
				var jrxml = "/u01/grea/logwire/projects/report/inland_zujian1.jrxml";
				var jasperDesign = JRXmlLoader.load(jrxml);
				var jasperReport = JasperCompileManager.compileReport(jasperDesign);
				var mainData = reportData.getMainData();

				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandZujianMeandateData.get("zujianParas"), new ListMapDataSource(mainData));

				var excelExporter = new JRXlsExporter();
				var excelOutstream = new ByteArrayOutputStream();
				excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
				excelExporter.exportReport();
				//附件名称;
				var excelFileName = (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息.xls';
				//文件存储
			  var UUID = Java.type("java.util.UUID");
			  var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
			  var url_code = fileid+'.xls';
			  var external_code = fileid+'.xls';
			  var filename_code = excelFileName + "=" + url_code;
			  logmsg("=========code=========" + url_code)
			  logmsg("=========filename_code=========" + filename_code)
				var documentMap =common.hashMap();
			  documentMap.put("code",url_code);
			  documentMap.put("data",excelOutstream.toByteArray());
			  $.queryService.insert("document_storage",documentMap);
			  logmsg("=========documentMap========" + documentMap)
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

				var title = (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息';
				var content = "您好！您有以下委托书，请及时处理(处理地址:https://otms.trinasolar.com/)：\n\t";
				serv_emailList.forEach(function (item) {
					// 检查承运商邮箱是否存在特殊字符
					logmsg("===========item===========" + item);
					if (common.checkSpecialStr(item.toString())) {
						throw '承运商['+ map.carrier +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
					}
					emailList.add(item);
				});
				if (otmHost.indexOf('otms.trinasolar')<0) {
					logmsg("======组件=====" + otmHost);
					// title="委托书提醒邮件";
					title = '【测试】' + (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息';
					// emailList = testMail4Zujian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length)

				// 发送邮件
				if (otmHost.indexOf('otms.trinasolar')<0) {
					// 测试
					// 测试邮箱
					var test_emailList = common.arrayList();
					test_emailList.add('ian.gao@logwirecloud.com')
					logmsg("===========test_emailList=======2====" + test_emailList);
					var test_ccList = common.arrayList();
					test_ccList.add('897480119@qq.com')
					logmsg("===========test_ccList=======2====" + test_ccList);
					messageEmailService.send(title, content, test_emailList, test_ccList, fileCodeList, "eu_email_account");
				}else {
					//正式
					var ccList = common.arrayList();
					messageEmailService.send(title, content, emailList, ccList, fileCodeList, "eu_email_account")
				}
			}else {
				// 3.2、国内料件
				var inlandLiaojianMeandateData = common.hashMap();
				if (!isSpData || isCarrierBulkPlan) {
					//非前端放货 或 按托盘调度的使用非SCP方法
					inlandLiaojianMeandateData = common.getTmInlandLiaojianMeandate(queryService,reportService,list,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
				}else {
					inlandLiaojianMeandateData = common.getTmInlandLiaojianMeandateScp(queryService,reportService,list,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source);
				}
				var reportData = new ReportData("inland_liaojian1", inlandLiaojianMeandateData.get("liaojianHeadData"), inlandLiaojianMeandateData.get("liaojianParas"));

				// 本地地址
				// var jrxml = "E:/project/TRINA-4/project/Trina4/logwire-code/report/inland_liaojian.jrxml";
				// 测试地址
				var jrxml = "/u01/grea/logwire/projects/report/inland_liaojian1.jrxml";
				var jasperDesign = JRXmlLoader.load(jrxml);
				var jasperReport = JasperCompileManager.compileReport(jasperDesign);
				var mainData = reportData.getMainData();

				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandLiaojianMeandateData.get("liaojianParas"), new ListMapDataSource(mainData));

				var excelExporter = new JRXlsExporter();
				var excelOutstream = new ByteArrayOutputStream();
				excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
				excelExporter.exportReport();
				// 附件名称
				var excelFileName = (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息.xls';
				//文件存储
			  var UUID = Java.type("java.util.UUID");
			  var fileid = UUID.randomUUID().toString().trim().replaceAll("-", "");
			  var url_code = fileid+'.xls';
			  var external_code = fileid+'.xls';
			  var filename_code = excelFileName + "=" + url_code;
			  logmsg("=========code=========" + url_code)
			  logmsg("=========filename_code=========" + filename_code)
				var documentMap =common.hashMap();
			  documentMap.put("code",url_code);
			  documentMap.put("data",excelOutstream.toByteArray());
			  $.queryService.insert("document_storage",documentMap);
			  logmsg("=========documentMap========" + documentMap)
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

				var title = (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息';
				var content = "您好！您有以下委托书，请及时处理(处理地址:https://otms.trinasolar.com/)：\n\t"
				serv_emailList.forEach(function (item) {
					// 检查承运商邮箱是否存在特殊字符
					logmsg("===========item===========" + item);
					if (common.checkSpecialStr(item.toString())) {
						throw '承运商['+ list[0].carrier +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
					}
					emailList.add(item);
				});
				if (otmHost.indexOf('otms.trinasolar')<0) {
					logmsg("======料件=====" + otmHost);
					// title="委托书提醒邮件(测试)";
					title = '【测试】' + (common.isNullOrEmpty(map.customer_name)? '' : (map.customer_name + '+')) + map.bl_no + ' ' + '托运信息';
					// emailList = testMail4Liaojian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length)
				// emailList.addAll(serv_emailList)

				// common.sendMeandateEmailWithExcel($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, excelOutstream);
				// 发送邮件
				if (otmHost.indexOf('otms.trinasolar')<0) {
					// 测试
					// 测试邮箱
					var test_emailList = common.arrayList();
					test_emailList.add('ian.gao@logwirecloud.com')
					logmsg("===========test_emailList=======2====" + test_emailList);
					var test_ccList = common.arrayList();
					test_ccList.add('897480119@qq.com')
					logmsg("===========test_ccList=======2====" + test_ccList);
					messageEmailService.send(title, content, test_emailList, test_ccList, fileCodeList, "eu_email_account");
				}else {
					//正式
					var ccList = common.arrayList();
					messageEmailService.send(title, content, emailList, ccList, fileCodeList, "eu_email_account")
				}
			}
			logmsg("========serv_email_by_bl_no====222====" + serv_email_by_bl_no);
			// 4、增加委托书发送记录
			$.queryService.createUpdate("tm_shipment").eq("bl_no",map.bl_no)
														.set("serv_email",serv_email_by_bl_no.get(map.bl_no).toString())
														.set("send_meandate_user",$.userName)
														.set("send_email_date",common.now())
														.set("log_email","Y")
														.update();
			$.queryService.createUpdate("tm_settlement").eq("bl_no",map.bl_no)
														.set("serv_email",serv_email_by_bl_no.get(map.bl_no).toString())
														.set("send_meandate_user",$.userName)
														.set("send_email_date",common.now())
														.set("log_email","Y")
														.update();
			var insert_map = common.hashMap();
			insert_map.put("shipment_id",map.id);
			insert_map.put("shipment_on",map.shipment_on);
			insert_map.put("bl_no",map.bl_no);
			insert_map.put("booking_no",map.booking_no);
			insert_map.put("send_email_date",common.now());
			insert_map.put("is_active","1");
			$.queryService.insert("tm_meandate_log",insert_map);
			// 23-03-03 gaoyang 增加发送委托书邮箱明细记录
			for (var i = 0; i < emailList.length; i++) {
				var insert_line_map = common.hashMap();
				insert_line_map.put("head_id",insert_map.id);
				insert_line_map.put("shipment_id",map.id);
				insert_line_map.put("shipment_no",map.shipment_no);
				insert_line_map.put("bl_no",map.bl_no);
				insert_line_map.put("booking_no",map.booking_no);
				insert_line_map.put("send_email_date",common.now());
				insert_line_map.put("email_address",emailList[i]);
				$.queryService.insert("tm_meandate_log_detail",insert_line_map);
			}
		}
	}
	response.code = 'none';
	response.message = '发送成功'
}

// 组件-删除国内委托书发送邮件
actions.deleteTmCmbuInlandMeandate = function($,namespace, request, response) {

	logmsg("========deleteTmCmbuInlandMeandate=======")
	var rows = request.body.selectedRows;
	logmsg("====rows====" + rows);
	var queryService = $.getQueryService();
	var reportService =$.getReportService();
	// var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
	var serv_email_map = common.hashMap();

	// 1、根据勾选的运单按提单号分组-attribute12
	// attribute12,parcel_zone,order_base_gid,servprov_gid,shipment_xid,shipment_gid
	var map_group_attribute12 = common.hashMap();
	for (var i = 0; i < rows.length; i++) {
		if (!map_group_attribute12.get(rows[i].bl_no)) {
			var list = common.arrayList();
			list.add(rows[i])
			map_group_attribute12.put(rows[i].bl_no,list);
		}else {
			map_group_attribute12.get(rows[i].bl_no).add(rows[i]);
		}
	}
	// 2、循环提单分组，分别检查是否存在委托书发送记录
	for (var key in map_group_attribute12) {
		logmsg("====key====" + key);
		var list = map_group_attribute12.get(key);
		var emailList = common.arrayList();
		// 2.1、检查该提单下，是否存在委托书发送记录--查询是否有委托书记录-非物理删除，is_active字段标记
		if (common.isNullOrEmpty(key)) {
			throw '勾选的运单中有提单号为空'
		}
		var meandate_send_log_list = $.queryService.select("tm_meandate_log").eq("bl_no",key).eq("is_active","1").findAll();
		if (meandate_send_log_list.size() <= 0) {
			throw '未查询到提单['+ key +']的委托书发送记录'
		}else {
			var bs_gid_list = common.arrayList();
			var bs_gid_str = ''
			for (var i = 0; i < list.length; i++) {
				if (common.isNullOrEmpty(list[i].send_email_date)) {
					throw '运单['+ list[i].shipment_no +']已删除委托书发送记录，请勿重复删除'
				}
				bs_gid_list.add(list[i].id);
				if (i == 0) {
		      bs_gid_str = "'" + list[0].id + "'";
		    }else {
		      bs_gid_str = bs_gid_str + ",'" + list[i].id + "'";
				}
			}
			// 2.2、将运单的委托书发送时间、物流邮件标记更新为空和N
			$.queryService.createUpdate("tm_shipment").in("id",bs_gid_list)
																			.set("send_email_date",null)
																			.set("send_meandate_user",null)
																			.set("log_email","N")
																			.set("serv_email",null)
																			.update();
			$.queryService.createUpdate("tm_shipment").in("id",bs_gid_list)
																			.set("send_email_date",null)
																			.set("send_meandate_user",null)
																			.set("log_email","N")
																			.set("serv_email",null)
																			.update();
			// 2.4、检查是否全部删除，是则更新委托书发送记录的is_active=0
			var check_log_sql = "select count(1) as countt from tri_tm_shipment where bl_no = '"+ key +"' and send_email_date is null";
			logmsg("check_log_sql===========" + check_log_sql);
			var check_log_list = $.queryService.jdbcTemplate.queryForList(check_log_sql)
			logmsg("check_log_list===========" + check_log_list);
			if (common.isNullOrEmpty(check_log_list[0].countt) || check_log_list[0].countt <= 0) {
				// 更新is_active为0
				$.queryService.createUpdate("tm_meandate_log").eq("bl_no",key).set("is_active","0").update();
			}
			// 2.5、发送提醒邮件
			// 2.5.1、检查【serv_email_map】中是否有值，有直接获取，没有则查询
			if (!serv_email_map.get(list[0].carrier_id)) {
				var servprov = queryService.select("md_party").eq("id",list[0].carrier_id).findAll();
				if (servprov.length <= 0) {
					throw '根据承运商['+ list[0].carrier +']查询不到运输点数据'
				}else {
					var servprovContact = queryService.select("md_contact").eq("party_id",list[0].carrier_id).findAll();
					if (servprovContact.length <= 0) {
						throw '承运商['+ list[0].carrier +']未维护联系人信息'
					}else {
						var emails = '';
						for (var i = 0; i < servprovContact.length; i++) {
							if (!common.isNullOrEmpty(servprovContact[i].email)) {
								emails = (emails=='') ? servprovContact[i].email : emails+','+servprovContact[i].email;
							}
						}
						if (emails == '') {
							throw '承运商['+ list[0].carrier +']维护的联系人数据，未填写邮箱信息'
						}else {
							logmsg("========emails========" + emails)
							serv_email_map.put(list[0].carrier_id,emails);
						}
					}
				}
			}
			var emails = serv_email_map.get(list[0].carrier_id);
			var serv_emailList = emails.toString().split(',');
			// 2.5.2、发送邮件
			var title = "运单号为'"+ list[0].shipment_no +"'、委托书号为：'"+ list[0].bl_no +"'的运输任务装车计划已取消，请勿安排车辆";
			var content = "运单号为'"+ list[0].shipment_no +"'、委托书号为：'"+ list[0].bl_no +"'的运输任务装车计划已取消，请勿安排车辆";
			serv_emailList.forEach(function (item) {
				// 检查承运商邮箱是否存在特殊字符
				logmsg("===========item===========" + item);
				if (common.checkSpecialStr(item.toString())) {
					throw '承运商['+ list[0].carrier +']维护的邮箱数据['+item+']存在特殊字符，请重新维护'
				}
				emailList.add(item);
			});
			if (otmHost.indexOf('otms.trinasolar')<0) {
				logmsg("======组件=====" + otmHost);
				var title = "【测试】运单号为'"+ list[0].shipment_no +"'、委托书号为：'"+ list[0].bl_no +"'的运输任务装车计划已取消，请勿安排车辆";
			}
			logmsg("===========emailList===========" + emailList);
			logmsg("===========emailList.length=========" + emailList.length);

			// 发送邮件
			if (otmHost.indexOf('otms.trinasolar')<0) {
				// 测试
				// 测试邮箱
				var test_emailList = common.arrayList();
				test_emailList.add('ian.gao@logwirecloud.com')
				logmsg("===========test_emailList=======2====" + test_emailList);
				var test_ccList = common.arrayList();
				test_ccList.add('897480119@qq.com')
				logmsg("===========test_ccList=======2====" + test_ccList);
				messageEmailService.sendNoAtt(title, content, test_emailList, test_ccList, "eu_email_account")
			}else {
				// 正式
				var ccList = common.arrayList();
				messageEmailService.sendNoAtt(title, content, emailList, ccList, "eu_email_account")
			}
		}
	}

	response.code = 'none';
	response.message = '删除成功'
}

common.getTmInlandZujianMeandateScp = function(queryService,reportService,rows,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source){
	logmsg("=============getTmInlandLiaojianMeandateScp============")
// function getTmInlandZujianMeandate(queryService,reportService,rows) {
	var inlandZujianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_zujian_map = common.hashMap();
	var attribute12_zujian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].order_type == '国内组件') {
			if (!attribute12_zujian_map[rows[i].bl_no]) {
				attribute12_zujian_map[rows[i].bl_no] = rows[i];
				attribute12_zujian_str = getBlNoStr(attribute12_zujian_str,rows[i].bl_no);
			}
		}else {
			throw '请勾选国内组件运单';
		}
	}
	logmsg("====attribute12_zujian_map====" + attribute12_zujian_map);
	logmsg("====attribute12_zujian_str====" + attribute12_zujian_str);
	// 2、按提单号分别查询数据
		var zujianLineMap = common.hashMap();
		var zujianShipLineMap = common.hashMap();
		var zujianHeadData = common.arrayList();
		// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
		// TO_CHAR(MIN(BS.early_pickup_date) + 1/3,'YYYY-mm-dd') AS PICKUP_DATE,
		var zujianHeadDataSql = "SELECT BS.BL_NO AS ATTRIBUTE12, max(bs.import_license_number) as PICKUP_CONTACT, max(bs.consignee_name) as DELIVERY_CONTACT, max(bs.carrier) as SER_NAME, (case when MAX(bs.channel) = 'COMMON' THEN (MIN(BS.early_pickup_date) + 1 / 3) ELSE TO_DATE(TO_CHAR((MIN(BS.early_pickup_date) + 1 / 3), 'YYYY-MM-DD'), 'YYYY-MM-DD') + 9/24 END) AS PICKUP_DATE, SUM(BS.pallets) AS PALLET_NUM, SUM(BS.weight) as TOTAL_WEIGHT, SUM(BS.volume) as TOTAL_VOLUME, sum(bs.qty) as TOTAL_PCS FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO IN ("+ attribute12_zujian_str +") GROUP BY BS.BL_NO"
		zujianHeadData = queryService.jdbcTemplate.queryForList(zujianHeadDataSql);
		logmsg("====zujianHeadData==1==" + zujianHeadData);
		// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
		// 2023-04-14 scp来的数据，去运单上的数据
		for (var i = 0; i < zujianHeadData.length; i++) {
			zujianHeadData[i].PALLET_NUM = common.isNullOrEmpty(zujianHeadData[i].PALLET_NUM) ? '' : zujianHeadData[i].PALLET_NUM.toString();
			zujianHeadData[i].TOTAL_PCS = common.isNullOrEmpty(zujianHeadData[i].TOTAL_PCS) ? '' : zujianHeadData[i].TOTAL_PCS.toString();
	    zujianHeadData[i].TOTAL_WEIGHT = common.isNullOrEmpty(zujianHeadData[i].TOTAL_WEIGHT) ? new BigDecimal(0) : zujianHeadData[i].TOTAL_WEIGHT;
			zujianHeadData[i].TOTAL_VOLUME = common.isNullOrEmpty(zujianHeadData[i].TOTAL_VOLUME) ? new BigDecimal(0) : zujianHeadData[i].TOTAL_VOLUME;
			zujianHeadData[i].REMARK = '';

	    var sourLocListSql = "select loc1.id,loc1.description from tri_tm_shipment bs left join tri_md_location loc1 on loc1.id = bs.source_location_id where bs.bl_no = '"+ zujianHeadData[i].ATTRIBUTE12 +"' group by loc1.id,loc1.description";
	    var sourLocList = queryService.jdbcTemplate.queryForList(sourLocListSql);
			var destLocListSql = "select loc2.id,loc2.description from tri_tm_shipment bs left join tri_md_location loc2 on loc2.id = bs.dest_location_id where bs.bl_no = '"+ zujianHeadData[i].ATTRIBUTE12 +"' group by loc2.id,loc2.description";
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
            var sour_linkman = common.isNullOrEmpty(sourContactList[j].name) ? '' : sourContactList[j].name;
            var sour_tel = common.isNullOrEmpty(sourContactList[j].phone) ? '' : sourContactList[j].phone;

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

	      if (pickup_addr != '') {
	        zujianHeadData[i].PICKUP_ADDR = pickup_addr;
	      }
	      if (pickup_contact != '' && common.isNullOrEmpty(zujianHeadData[i].PICKUP_CONTACT)) {
	        zujianHeadData[i].PICKUP_CONTACT = pickup_contact;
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
            var dest_linkman = common.isNullOrEmpty(destContactList[j].name) ? '' : destContactList[j].name;
            var dest_tel = common.isNullOrEmpty(destContactList[j].phone) ? '' : destContactList[j].phone;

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

	      if (delivery_addr != '') {
	        zujianHeadData[i].DELIVERY_ADDR = delivery_addr;
	      }
	      if (delivery_contact != '' && common.isNullOrEmpty(zujianHeadData[i].DELIVERY_CONTACT)) {
	        zujianHeadData[i].DELIVERY_CONTACT = delivery_contact;
	      }
	    }
			zujianHeadData[i].PICKUP_ADDR = common.isNullOrEmpty(zujianHeadData[i].PICKUP_ADDR) ? '' : zujianHeadData[i].PICKUP_ADDR;
			zujianHeadData[i].PICKUP_CONTACT = common.isNullOrEmpty(zujianHeadData[i].PICKUP_CONTACT) ? '' : zujianHeadData[i].PICKUP_CONTACT;
			zujianHeadData[i].DELIVERY_ADDR = common.isNullOrEmpty(zujianHeadData[i].DELIVERY_ADDR) ? '' : zujianHeadData[i].DELIVERY_ADDR;
			zujianHeadData[i].DELIVERY_CONTACT = common.isNullOrEmpty(zujianHeadData[i].DELIVERY_CONTACT) ? '' : zujianHeadData[i].DELIVERY_CONTACT;
		}
		logmsg("====zujianHeadData==2==" + zujianHeadData);
		// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
		for (var key in attribute12_zujian_map) {
			logmsg("====key====" + key);
			// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
			// 230302 gaoyang 增加字段：单车片数/型号/功率
			var zujianShipLineSql = "SELECT SH.SHIPMENT_NO AS SHIPMENT_XID, SH.equipment || ' ' || (case when RG.is_high_speed is null then ''WHEN RG.is_high_speed = '1' then '高速' else '非高速' end) AS VEHICLE_TYPE, SH.truck_no as PLATE_NO, SH.driver_name AS DRIVER_NO, SH.driver_tel AS MOBILE_NO,SH.customer_name AS CUSTOMER, SH.QTY AS TOTAL_PCS, SH.pallets AS PALLET_NUM, NVL((LISTAGG(SH.Combined_Current_Grading, '/') WITHIN GROUP(ORDER BY SH.Combined_Current_Grading)), NVL((LISTAGG(SHL.CURRENT_GRADING, '/') WITHIN GROUP(ORDER BY SHL.CURRENT_GRADING)), '')) AS STALL, SH.term_location_text AS OTHER_REMARK, SH.warehouse_remark AS STORE_REMARK,NVL((LISTAGG(SHL.PRODUCT_CODE, '/') WITHIN GROUP(ORDER BY SHL.PRODUCT_CODE)), '') AS PACKAGED_ITEM,NVL((LISTAGG(SHL.POWER, '/') WITHIN GROUP(ORDER BY SHL.POWER)), '') AS POWER, TO_CHAR((SH.early_pickup_date + 1 / 3), 'YYYY-MM-DD') as SH_PICKUP_DATE,SH.FREE_QTY from tri_tm_shipment SH left join tri_tm_basic_rate RG on SH.land_rate_id = RG.ID LEFT JOIN TRI_TM_SHIPMENT_LINE SHL ON SH.ID = SHL.SHIPMENT_ID WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' AND SHL.SCP_DELETED <> 'Y' GROUP BY SH.SHIPMENT_NO,SH.equipment,SH.truck_no,SH.driver_name, SH.driver_tel,SH.customer_name,SH.QTY, SH.pallets,RG.is_high_speed,SH.term_location_text,SH.warehouse_remark,SH.early_pickup_date,SH.FREE_QTY"
			// var zujianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7) || ' ' || RG.ATTRIBUTE17 AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER,  SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS,   SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, 	NVL((LISTAGG(SHL.CURRENT_GRADING, '/') WITHIN GROUP(ORDER BY SHL.CURRENT_GRADING)), '') AS STALL, 	SH.TERM_LOCATION_TEXT AS OTHER_REMARK, 	NVL((LISTAGG(PI.PACKAGED_ITEM_XID, '/') WITHIN GROUP(ORDER BY PI.PACKAGED_ITEM_XID)), '') AS PACKAGED_ITEM, 	NVL((LISTAGG(SHL.POWER, '/') WITHIN GROUP(ORDER BY SHL.POWER)), '') AS POWER 	FROM SHIPMENT SH 	LEFT JOIN RATE_GEO RG ON SH.RATE_GEO_GID = RG.RATE_GEO_GID 	LEFT JOIN TRI_SHIPMENT_LINE SHL ON SHL.SHIPMENT_GID = SH.SHIPMENT_GID 	LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = SHL.PACKAGED_ITEM_GID 	WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') 	AND SH.ATTRIBUTE12 = '"+ key +"' 	AND PI.PACKAGED_ITEM_XID <> 'DEFAULT' 	AND SHL.SCP_DELETED <> 'Y' 	GROUP BY SH.SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7), SH.ATTRIBUTE11, SH.ATTRIBUTE9, SH.ATTRIBUTE10, SH.ATTRIBUTE6, SH.TOTAL_ITEM_PACKAGE_COUNT, SH.TOTAL_SHIP_UNIT_COUNT, SH.TERM_LOCATION_TEXT, RG.ATTRIBUTE17"
			logmsg("====zujianShipLineSql==1==" + zujianShipLineSql);
			var zujianShipLineData = queryService.jdbcTemplate.queryForList(zujianShipLineSql);
			logmsg("====zujianShipLineData==1==" + zujianShipLineData);
			for (var j = 0; j < zujianShipLineData.length; j++) {
				// 去重
				var shipment_no = zujianShipLineData[j].SHIPMENT_XID;
				var store_remark = zujianShipLineData[j].STORE_REMARK;
				if (common.isNullOrEmpty(store_remark) || store_remark == 'null' || store_remark == 'NULL') {
					var distinct_store_sql = "select (source_location_name||'_'||sum(pallets)) as store from tri_tm_shipment_line where shipment_no = '"+ shipment_no +"' AND SCP_DELETED<>'Y' group by source_location_name";
					var distinct_store_list = queryService.jdbcTemplate.queryForList(distinct_store_sql);
					if (distinct_store_list.size() > 0) {
						for (var k = 0; k < distinct_store_list.length; k++) {
							if (k==0) {
								zujianShipLineData[j].STORE_REMARK = distinct_store_list[k].store;
							}else {
								zujianShipLineData[j].STORE_REMARK = zujianShipLineData[j].STORE_REMARK + '/' + distinct_store_list[k].store;
							}
						}
					}else {
						zujianShipLineData[j].STORE_REMARK = '';
					}
				}
				if (!common.isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM)) {
					var distinct_type_list = zujianShipLineData[j].PACKAGED_ITEM.toString().split('/');
					var set = new java.util.HashSet();
					distinct_type_list.forEach(function (distinct_type) {
			        set.add(distinct_type);
			    })
					var packaged_item = ''
					set.forEach(function(setr){
						if (packaged_item == '') {
							packaged_item = setr;
						}else {
							packaged_item = packaged_item + '/' + setr
						}
					})
					zujianShipLineData[j].PACKAGED_ITEM = (packaged_item == '') ? zujianShipLineData[j].PACKAGED_ITEM : packaged_item;
				}
				if (!common.isNullOrEmpty(zujianShipLineData[j].POWER)) {
					var distinct_power_list = zujianShipLineData[j].POWER.toString().split('/');
					var set = new java.util.HashSet();
					distinct_power_list.forEach(function (distinct_power) {
							set.add(distinct_power);
					})
					var power = ''
					set.forEach(function(setr){
						if (power == '') {
							power = setr;
						}else {
							power = power + '/' + setr
						}
					})
					// zujianShipLineData[j].POWER = (power == '') ? zujianShipLineData[j].POWER : power;
					// logmsg("power===========" + power);
					zujianShipLineData[j].POWER = (power == '') ? zujianShipLineData[j].POWER.toString() : power.toString();
					logmsg("power=======1====" + power);
				}else {
					zujianShipLineData[j].POWER = ''
					logmsg("power=======2====" + power);
				}
				if (!common.isNullOrEmpty(zujianShipLineData[j].STALL)) {
					var distinct_stall_list = zujianShipLineData[j].STALL.toString().split('/');
					var set = new java.util.HashSet();
					distinct_stall_list.forEach(function (distinct_stall) {
							set.add(distinct_stall);
					})
					var stall = ''
					set.forEach(function(setr){
						if (stall == '') {
							stall = setr;
						}else {
							stall = stall + '/' + setr
						}
					})
					zujianShipLineData[j].STALL = (stall == '') ? zujianShipLineData[j].STALL : stall;
				}
				//车牌为空则转成string
				zujianShipLineData[j].DRIVER_NO = common.isNullOrEmpty(zujianShipLineData[j].DRIVER_NO) ? '' : zujianShipLineData[j].DRIVER_NO;
				zujianShipLineData[j].MOBILE_NO = common.isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? '' : zujianShipLineData[j].MOBILE_NO;
				zujianShipLineData[j].DRIVER_MSG = common.isNullOrEmpty(zujianShipLineData[j].DRIVER_NO) ? (common.isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? ' ' : '手机:'+zujianShipLineData[j].MOBILE_NO) : (zujianShipLineData[j].DRIVER_NO + (common.isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? '' : '\n手机:'+zujianShipLineData[j].MOBILE_NO));
				logmsg("===========zujianShipLineData[j].DRIVER_MSG=======" + zujianShipLineData[j].DRIVER_MSG);

				zujianShipLineData[j].SH_PICKUP_DATE = key + (common.isNullOrEmpty(zujianShipLineData[j].SH_PICKUP_DATE) ? ' ' : ('\n'+zujianShipLineData[j].SH_PICKUP_DATE))

				if (!common.isNullOrEmpty(zujianShipLineData[j].FREE_QTY) && zujianShipLineData[j].FREE_QTY > 0) {
					zujianShipLineData[j].OTHER_REMARK = '免费片数:' + zujianShipLineData[j].FREE_QTY + ';' + (!common.isNullOrEmpty(zujianShipLineData[j].OTHER_REMARK) ? ('\n其他备注：' + zujianShipLineData[j].OTHER_REMARK) : '')
				}
				zujianShipLineData[j].OTHER_REMARK =  (common.isNullOrEmpty(zujianShipLineData[j].OTHER_REMARK) ? ' ' : (zujianShipLineData[j].OTHER_REMARK));
				zujianShipLineData[j].put("attribute12",key);
			}
			logmsg("====zujianShipLineData==2==" + zujianShipLineData);
			var zujianShipLineDataSource = new ListMapDataSource(zujianShipLineData);
			zujianShipLineMap.put(key, zujianShipLineDataSource);
			// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
			var zujianLineSql = "SELECT SHL.PRODUCT_CODE AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package_type AS PACKING_UNIT FROM TRI_TM_SHIPMENT_LINE SHL LEFT JOIN TRI_TM_SHIPMENT SH ON SH.ID = SHL.SHIPMENT_ID LEFT JOIN TRI_MD_PRODUCT PRD ON PRD.CODE = SHL.PRODUCT_CODE WHERE SH.SHIPMENT_TYPE = '1' AND SHL.SCP_DELETED<>'Y' AND SH.BL_NO = '"+ key +"' GROUP BY SHL.PRODUCT_CODE, SHL.package_type"
			// var zujianLineSql = "SELECT PI.PACKAGED_ITEM_XID AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package AS PACKING_UNIT FROM TRI_SHIPMENT_LINE SHL LEFT JOIN SHIPMENT SH ON SH.SHIPMENT_GID = SHL.SHIPMENT_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = SHL.PACKAGED_ITEM_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SHL.PACKAGED_ITEM_XID <> 'DEFAULT' AND SHL.SCP_DELETED<>'Y' AND SH.ATTRIBUTE12 = '"+ key +"' GROUP BY PI.PACKAGED_ITEM_XID, SHL.package";
			logmsg("==========zujianLineSql========" + zujianLineSql);
			var zujianLineData = queryService.jdbcTemplate.queryForList(zujianLineSql);
			logmsg("==========zujianLineData====1====" + zujianLineData);
			var total_pallet_weight = 0;
			var total_pallet_volume = 0;
			for (var j = 0; j < zujianLineData.length; j++) {
				zujianLineData[j].PALLET_NUM = common.isNullOrEmpty(zujianLineData[j].PALLET_NUM) ? '0' : zujianLineData[j].PALLET_NUM.toString();
				zujianLineData[j].TOTAL_PCS = common.isNullOrEmpty(zujianLineData[j].TOTAL_PCS) ? '0' : zujianLineData[j].TOTAL_PCS.toString();
				zujianLineData[j].FREE_PCS = common.isNullOrEmpty(zujianLineData[j].FREE_PCS) ? '0' : zujianLineData[j].FREE_PCS.toString();
				// logmsg("==========zujianLineData[j].TOTAL_PCS=====1===" + zujianLineData[j].TOTAL_PCS);
				// logmsg("==========zujianLineData[j].FREE_PCS========" + zujianLineData[j].FREE_PCS);
				zujianLineData[j].TOTAL_PCS = (zujianLineData[j].TOTAL_PCS - zujianLineData[j].FREE_PCS).toString();
				// logmsg("==========zujianLineData[j].TOTAL_PCS=====2===" + zujianLineData[j].TOTAL_PCS);
				zujianLineData[j].put("attribute12",key);
				//查询长宽高、大小包装
				if (rows[0].business_type != 'RMA业务') {
					var hwl_sql = "select PKG.PKG_LENGTH, PKG.PKG_WIDTH, PKG.PKG_HEIGHT, PKG.PKG_WEIGHT from tri_md_sku_package_v PKG where sku = '"+ zujianLineData[j].GOODS_NAME +"'";
					var hwl_list = queryService.jdbcTemplate.queryForList(hwl_sql);
					if (hwl_list.length > 0) {
						var max_weight = 0;
						var max_length = 0;
						var max_width = 0;
						var max_height = 0;
						for (var i = 0; i < hwl_list.length; i++) {
							max_weight = (max_weight < hwl_list[i].PKG_WEIGHT) ? hwl_list[i].PKG_WEIGHT : max_weight;
							max_length = (max_length < hwl_list[i].PKG_LENGTH) ? hwl_list[i].PKG_LENGTH : max_length;
							max_width = (max_width < hwl_list[i].PKG_WIDTH) ? hwl_list[i].PKG_WIDTH : max_width;
							max_height = (max_height < hwl_list[i].PKG_HEIGHT) ? hwl_list[i].PKG_HEIGHT : max_height;
						}
						zujianLineData[j].PALLET_WEIGHT = new BigDecimal(max_weight);
						zujianLineData[j].PALLET_LENGTH = new BigDecimal(max_length);
						zujianLineData[j].PALLET_WIDTH = new BigDecimal(max_width);
						zujianLineData[j].PALLET_HEIGHT = new BigDecimal(max_height);
						zujianLineData[j].PALLET_VOLUME = new BigDecimal((parseFloat(max_length * max_width * max_height)/1000000000).toFixed(4));
						total_pallet_weight = total_pallet_weight + zujianLineData[j].PALLET_WEIGHT*zujianLineData[j].PALLET_NUM;
						total_pallet_volume = total_pallet_volume + zujianLineData[j].PALLET_VOLUME*zujianLineData[j].PALLET_NUM;
					}
				}
			}
			zujianHeadData[0].TOTAL_WEIGHT = new BigDecimal(common.isNullOrEmpty(total_pallet_weight) ? 0 : total_pallet_weight);
			zujianHeadData[0].TOTAL_VOLUME = new BigDecimal(common.isNullOrEmpty(total_pallet_volume) ? 0 : parseFloat(total_pallet_volume).toFixed(4));
			var lineDataSource = new ListMapDataSource(zujianLineData);
			zujianLineMap.put(key, lineDataSource);
		}
		logmsg("==========zujianLineMap========" + zujianLineMap);
	// 3、获取报表文件、构造数据
	var zujianParas = common.hashMap();

	var inland_zujian_shipline = reportService.getJasperReport("inland_zujian_shipline");//文件名
	zujianParas.put("inland_zujian_shipline",inland_zujian_shipline);
	zujianParas.put("inland_zujian_shipline_data",zujianShipLineMap);
	var inland_zujian_line = reportService.getJasperReport("inland_zujian_line");//文件名
	zujianParas.put("inland_zujian_line",inland_zujian_line);
	zujianParas.put("inland_zujian_line_data",zujianLineMap);
	logmsg("====zujianParas====" + zujianParas);

	inlandZujianMeandateData.put("zujianHeadData",zujianHeadData);
	inlandZujianMeandateData.put("zujianParas",zujianParas);
	return inlandZujianMeandateData;
}

common.getTmInlandLiaojianMeandateScp = function(queryService,reportService,rows,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source){
	logmsg("=============getTmInlandLiaojianMeandateScp============")
// function getTmInlandLiaojianMeandate(queryService,reportService,rows) {
	var inlandLiaojianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_liaojian_map = common.hashMap();
	var attribute12_liaojian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].order_type.indexOf("国内")>=0) {
			if (!attribute12_liaojian_map[rows[i].bl_no]) {
				attribute12_liaojian_map[rows[i].bl_no] = rows[i];
				attribute12_liaojian_str = getBlNoStr(attribute12_liaojian_str,rows[i].bl_no);
			}
		}else {
			throw '请勾选国内料件运输计划';
		}
	}
	logmsg("====attribute12_liaojian_map====" + attribute12_liaojian_map);
	logmsg("====attribute12_liaojian_str====" + attribute12_liaojian_str);
	// 2、按提单号分别查询数据
	var liaojianLineMap = common.hashMap();
	var liaojianShipLineMap = common.hashMap();
	var liaojianHeadData = common.arrayList();
	// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
	// 2023-03-02 gaoyang 料件-备注字段取订单导入时的订单备注信息--SPT.ATTRIBUTE14 AS REMARK
	var liaojianHeadDataSql = "SELECT BS.BL_NO AS ATTRIBUTE12, max(bs.import_license_number) as PICKUP_CONTACT, max(bs.consignee_name) as DELIVERY_CONTACT, max(bs.warehouse_remark) as REMARK, max(bs.carrier) as SER_NAME, (case when MAX(bs.channel) = 'COMMON' THEN (MIN(BS.early_pickup_date) + 1 / 3) ELSE TO_DATE(TO_CHAR((MIN(BS.early_pickup_date) + 1 / 3), 'YYYY-MM-DD'), 'YYYY-MM-DD') + 9/24 END) AS PICKUP_DATE, SUM(BS.pallets) AS PALLET_NUM, SUM(BS.weight) as TOTAL_WEIGHT, SUM(BS.volume) as TOTAL_VOLUME, sum(bs.qty) as TOTAL_PCS FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO IN ("+ attribute12_liaojian_str +") GROUP BY BS.BL_NO"

	// var liaojianHeadDataSql = "SELECT SPT.ATTRIBUTE12,NVL(SPT.ATTRIBUTE14,' ') AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_liaojian_str +") AND ROWNUM <= 1";
	liaojianHeadData = queryService.jdbcTemplate.queryForList(liaojianHeadDataSql);
	logmsg("====liaojianHeadData====" + liaojianHeadData);
	// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
	// 2023-04-14 scp来的数据，去运单上的数据
	for (var i = 0; i < liaojianHeadData.length; i++) {
		liaojianHeadData[i].PALLET_NUM = common.isNullOrEmpty(liaojianHeadData[i].PALLET_NUM) ? '' : liaojianHeadData[i].PALLET_NUM.toString();
		liaojianHeadData[i].TOTAL_PCS = common.isNullOrEmpty(liaojianHeadData[i].TOTAL_PCS) ? '' : liaojianHeadData[i].TOTAL_PCS.toString();
    liaojianHeadData[i].TOTAL_WEIGHT = common.isNullOrEmpty(liaojianHeadData[i].TOTAL_WEIGHT) ? new BigDecimal(0) : liaojianHeadData[i].TOTAL_WEIGHT;
		liaojianHeadData[i].TOTAL_VOLUME = common.isNullOrEmpty(liaojianHeadData[i].TOTAL_VOLUME) ? new BigDecimal(0) : liaojianHeadData[i].TOTAL_VOLUME;
		liaojianHeadData[i].REMARK = '';

    var sourLocListSql = "select loc1.id,loc1.description from tri_tm_shipment bs left join tri_md_location loc1 on loc1.id = bs.source_location_id where bs.bl_no = '"+ liaojianHeadData[i].ATTRIBUTE12 +"' group by loc1.id,loc1.description";
		if (data_source == 'BPM') {
			sourLocListSql = "select loc1.id,loc1.description from tri_tm_shipment_line bsl left join tri_md_location loc1 on loc1.id = bsl.source_location_id where bsl.shipment_id in (select id from tri_tm_shipment where bl_no = '"+ liaojianHeadData[i].ATTRIBUTE12 +"') group by loc1.id,loc1.description";
		}
    var sourLocList = queryService.jdbcTemplate.queryForList(sourLocListSql);

		var destLocListSql = "select loc2.id,loc2.description from tri_tm_shipment bs left join tri_md_location loc2 on loc2.id = bs.dest_location_id where bs.bl_no = '"+ liaojianHeadData[i].ATTRIBUTE12 +"' group by loc2.id,loc2.description";
		if (data_source == 'BPM') {
			destLocListSql = "select loc2.id,loc2.description from tri_tm_shipment_line bsl left join tri_md_location loc2 on loc2.id = bsl.dest_location_id where bsl.shipment_id in (select id from tri_tm_shipment where bl_no = '"+ liaojianHeadData[i].ATTRIBUTE12 +"') group by loc2.id,loc2.description";
		}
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
          var sour_linkman = common.isNullOrEmpty(sourContactList[j].name) ? '' : sourContactList[j].name;
          var sour_tel = common.isNullOrEmpty(sourContactList[j].phone) ? '' : sourContactList[j].phone;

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

      if (pickup_addr != '') {
        liaojianHeadData[i].PICKUP_ADDR = pickup_addr;
      }
      if (pickup_contact != '' && common.isNullOrEmpty(liaojianHeadData[i].PICKUP_CONTACT)) {
        liaojianHeadData[i].PICKUP_CONTACT = pickup_contact;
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
          var dest_linkman = common.isNullOrEmpty(destContactList[j].name) ? '' : destContactList[j].name;
          var dest_tel = common.isNullOrEmpty(destContactList[j].phone) ? '' : destContactList[j].phone;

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

      if (delivery_addr != '') {
        liaojianHeadData[i].DELIVERY_ADDR = delivery_addr;
      }
      if (delivery_contact != '' && common.isNullOrEmpty(liaojianHeadData[i].DELIVERY_CONTACT)) {
        liaojianHeadData[i].DELIVERY_CONTACT = delivery_contact;
      }
    }
		liaojianHeadData[i].PICKUP_ADDR = common.isNullOrEmpty(liaojianHeadData[i].PICKUP_ADDR) ? '' : liaojianHeadData[i].PICKUP_ADDR;
		liaojianHeadData[i].PICKUP_CONTACT = common.isNullOrEmpty(liaojianHeadData[i].PICKUP_CONTACT) ? '' : liaojianHeadData[i].PICKUP_CONTACT;
		liaojianHeadData[i].DELIVERY_ADDR = common.isNullOrEmpty(liaojianHeadData[i].DELIVERY_ADDR) ? '' : liaojianHeadData[i].DELIVERY_ADDR;
		liaojianHeadData[i].DELIVERY_CONTACT = common.isNullOrEmpty(liaojianHeadData[i].DELIVERY_CONTACT) ? '' : liaojianHeadData[i].DELIVERY_CONTACT;
	}
	// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
	for (var key in attribute12_liaojian_map) {
		logmsg("====key====" + key);
		// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
		// NVL((LISTAGG(SHL.PRODUCT_CODE, '/') WITHIN GROUP(ORDER BY SHL.PRODUCT_CODE)), '') AS PACKAGED_ITEM
		var liaojianShipLineSql = "SELECT SH.SHIPMENT_NO AS SHIPMENT_XID, SH.equipment || ' ' || (case when RG.is_high_speed is null then ''WHEN RG.is_high_speed = '1' then '高速' else '非高速' end) AS VEHICLE_TYPE, SH.truck_no as PLATE_NO, SH.driver_name AS DRIVER_NO, SH.driver_tel AS MOBILE_NO,SH.customer_name AS CUSTOMER, SH.QTY AS TOTAL_PCS, SH.pallets AS PALLET_NUM, SH.term_location_text AS OTHER_REMARK,max(SHL.PRODUCT_CODE) AS PACKAGED_ITEM, NVL((LISTAGG(SHL.PRODUCT_NAME, '/') WITHIN GROUP(ORDER BY SHL.PRODUCT_NAME)), '') AS PACKAGED_ITEM1, NVL((LISTAGG(SH.source_location_name, '/') WITHIN GROUP(ORDER BY SH.source_location_name)), '') AS SOURCE_LOCATION, NVL((LISTAGG(SH.dest_location_name, '/') WITHIN GROUP(ORDER BY SH.dest_location_name)), '') AS DESTINATION_LOCATION, TO_CHAR((SH.early_pickup_date + 1 / 3), 'YYYY-MM-DD HH24') as SH_PICKUP_DATE from tri_tm_shipment SH left join tri_tm_basic_rate RG on SH.land_rate_id = RG.ID LEFT JOIN TRI_TM_SHIPMENT_LINE SHL ON SH.ID = SHL.SHIPMENT_ID WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' AND SHL.SCP_DELETED <> 'Y' GROUP BY SH.SHIPMENT_NO,SH.equipment,SH.truck_no,SH.driver_name, SH.driver_tel,SH.customer_name,SH.QTY, SH.pallets,RG.is_high_speed, SH.term_location_text,SH.early_pickup_date"
		logmsg("====liaojianShipLineSql==1==" + liaojianShipLineSql);
		var liaojianShipLineData = queryService.jdbcTemplate.queryForList(liaojianShipLineSql);
		logmsg("====liaojianShipLineData==1==" + liaojianShipLineData);
		for (var j = 0; j < liaojianShipLineData.length; j++) {
			liaojianShipLineData[j].DRIVER_NO = common.isNullOrEmpty(liaojianShipLineData[j].DRIVER_NO) ? '' : liaojianShipLineData[j].DRIVER_NO;
			liaojianShipLineData[j].MOBILE_NO = common.isNullOrEmpty(liaojianShipLineData[j].MOBILE_NO) ? '' : liaojianShipLineData[j].MOBILE_NO;
			liaojianShipLineData[j].DRIVER_MSG = common.isNullOrEmpty(liaojianShipLineData[j].DRIVER_NO) ? (common.isNullOrEmpty(liaojianShipLineData[j].MOBILE_NO) ? ' ' : '手机:'+liaojianShipLineData[j].MOBILE_NO) : (liaojianShipLineData[j].DRIVER_NO + (common.isNullOrEmpty(liaojianShipLineData[j].MOBILE_NO) ? '' : '\n手机:'+liaojianShipLineData[j].MOBILE_NO));
			logmsg("===========liaojianShipLineData[j].DRIVER_MSG=======" + liaojianShipLineData[j].DRIVER_MSG);

			liaojianShipLineData[j].SH_PICKUP_DATE = key + (common.isNullOrEmpty(liaojianShipLineData[j].SH_PICKUP_DATE) ? ' ' : ('\n'+liaojianShipLineData[j].SH_PICKUP_DATE+'点'))

			liaojianShipLineData[j].OTHER_REMARK =  (common.isNullOrEmpty(liaojianShipLineData[j].OTHER_REMARK) ? ' ' : (liaojianShipLineData[j].OTHER_REMARK));
			// 去重
			if (data_source=='BPM' && !common.isNullOrEmpty(liaojianShipLineData[j].PACKAGED_ITEM1)) {
				var distinct_packaged_list = liaojianShipLineData[j].PACKAGED_ITEM1.toString().split('/');
				var set = new java.util.HashSet();
				distinct_packaged_list.forEach(function (distinct_packaged) {
						set.add(distinct_packaged);
				})
				var distinct_packaged_str = ''
				set.forEach(function(setr){
					if (distinct_packaged_str == '') {
						distinct_packaged_str = setr;
					}else {
						distinct_packaged_str = distinct_packaged_str + '/' + setr
					}
				})
				liaojianShipLineData[j].PACKAGED_ITEM = (distinct_packaged_str == '') ? liaojianShipLineData[j].PACKAGED_ITEM : distinct_packaged_str;
			}
			if (!common.isNullOrEmpty(liaojianShipLineData[j].SOURCE_LOCATION)) {
				var distinct_sour_list = liaojianShipLineData[j].SOURCE_LOCATION.toString().split('/');
				var set = new java.util.HashSet();
				distinct_sour_list.forEach(function (distinct_sour) {
						set.add(distinct_sour);
				})
				var source_location = ''
				set.forEach(function(setr){
					if (source_location == '') {
						source_location = setr;
					}else {
						source_location = source_location + '/' + setr
					}
				})
				liaojianShipLineData[j].SOURCE_LOCATION = (source_location == '') ? liaojianShipLineData[j].SOURCE_LOCATION : source_location;
			}
			if (!common.isNullOrEmpty(liaojianShipLineData[j].DESTINATION_LOCATION)) {
				var distinct_dest_list = liaojianShipLineData[j].DESTINATION_LOCATION.toString().split('/');
				var set = new java.util.HashSet();
				distinct_dest_list.forEach(function (distinct_dest) {
						set.add(distinct_dest);
				})
				var destination_location = ''
				set.forEach(function(setr){
					if (destination_location == '') {
						destination_location = setr;
					}else {
						destination_location = destination_location + '/' + setr
					}
				})
				liaojianShipLineData[j].DESTINATION_LOCATION = (destination_location == '') ? liaojianShipLineData[j].DESTINATION_LOCATION : destination_location;
			}
			liaojianShipLineData[j].put("attribute12",key);
		}
		var liaojianShipLineDataSource = new ListMapDataSource(liaojianShipLineData);
		liaojianShipLineMap.put(key, liaojianShipLineDataSource);
		// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
		var liaojianLineSql = "SELECT NVL(SHL.PRODUCT_CODE,SHL.PRODUCT_NAME) AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package_type AS PACKING_UNIT FROM TRI_TM_SHIPMENT_LINE SHL LEFT JOIN TRI_TM_SHIPMENT SH ON SH.ID = SHL.SHIPMENT_ID LEFT JOIN TRI_MD_PRODUCT PRD ON PRD.CODE = SHL.PRODUCT_CODE WHERE SH.SHIPMENT_TYPE = '1' AND SHL.SCP_DELETED<>'Y' AND SH.BL_NO = '"+ key +"' GROUP BY NVL(SHL.PRODUCT_CODE,SHL.PRODUCT_NAME), SHL.package_type"
		logmsg("==========liaojianLineSql========" + liaojianLineSql);
		var liaojianLineData = queryService.jdbcTemplate.queryForList(liaojianLineSql);
		logmsg("==========liaojianLineData====1====" + liaojianLineData);
		var total_pallet_weight = 0;
		var total_pallet_volume = 0;
		for (var j = 0; j < liaojianLineData.length; j++) {
			liaojianLineData[j].PALLET_NUM = common.isNullOrEmpty(liaojianLineData[j].PALLET_NUM) ? '0' : liaojianLineData[j].PALLET_NUM.toString();
			// liaojianLineData[j].TOTAL_PCS = common.isNullOrEmpty(liaojianLineData[j].TOTAL_PCS) ? '0' : liaojianLineData[j].TOTAL_PCS.toString();
			// liaojianLineData[j].FREE_PCS = common.isNullOrEmpty(liaojianLineData[j].FREE_PCS) ? '0' : liaojianLineData[j].FREE_PCS.toString();
			liaojianLineData[j].put("attribute12",key);
			//查询长宽高、大小包装
			if (rows[0].business_type != 'RMA业务') {
				var hwl_sql = "select PKG.PKG_LENGTH, PKG.PKG_WIDTH, PKG.PKG_HEIGHT, PKG.PKG_WEIGHT from tri_md_sku_package_v PKG where sku = '"+ liaojianLineData[j].GOODS_NAME +"'";
				var hwl_list = queryService.jdbcTemplate.queryForList(hwl_sql);
				if (hwl_list.length > 0) {
					var max_weight = 0;
					var max_length = 0;
					var max_width = 0;
					var max_height = 0;
					for (var i = 0; i < hwl_list.length; i++) {
						max_weight = (max_weight < hwl_list[i].PKG_WEIGHT) ? hwl_list[i].PKG_WEIGHT : max_weight;
						max_length = (max_length < hwl_list[i].PKG_LENGTH) ? hwl_list[i].PKG_LENGTH : max_length;
						max_width = (max_width < hwl_list[i].PKG_WIDTH) ? hwl_list[i].PKG_WIDTH : max_width;
						max_height = (max_height < hwl_list[i].PKG_HEIGHT) ? hwl_list[i].PKG_HEIGHT : max_height;
					}
					liaojianLineData[j].PALLET_WEIGHT = new BigDecimal(max_weight);
					liaojianLineData[j].PALLET_LENGTH = new BigDecimal(max_length);
					liaojianLineData[j].PALLET_WIDTH = new BigDecimal(max_width);
					liaojianLineData[j].PALLET_HEIGHT = new BigDecimal(max_height);
					liaojianLineData[j].PALLET_VOLUME = new BigDecimal((parseFloat(max_length * max_width * max_height)/1000000000).toFixed(4));
					total_pallet_weight = total_pallet_weight + liaojianLineData[j].PALLET_WEIGHT*liaojianLineData[j].PALLET_NUM;
					total_pallet_volume = total_pallet_volume + liaojianLineData[j].PALLET_VOLUME*liaojianLineData[j].PALLET_NUM;
				}
			}
		}
		liaojianHeadData[0].TOTAL_WEIGHT = new BigDecimal(common.isNullOrEmpty(total_pallet_weight) ? 0 : total_pallet_weight);
		liaojianHeadData[0].TOTAL_VOLUME = new BigDecimal(common.isNullOrEmpty(total_pallet_volume) ? 0 : parseFloat(total_pallet_volume).toFixed(4));
		var lineDataSource = new ListMapDataSource(liaojianLineData);
		liaojianLineMap.put(key, lineDataSource);
	}
  // 3、获取报表文件、构造数据
  var liaojianParas = common.hashMap();

  var inland_liaojian_shipline = reportService.getJasperReport("inland_liaojian_shipline");//文件名
  liaojianParas.put("inland_liaojian_shipline",inland_liaojian_shipline);
  liaojianParas.put("inland_liaojian_shipline_data",liaojianShipLineMap);
  var inland_liaojian_line = reportService.getJasperReport("inland_liaojian_line");//文件名
  liaojianParas.put("inland_liaojian_line",inland_liaojian_line);
  liaojianParas.put("inland_liaojian_line_data",liaojianLineMap);
  logmsg("====liaojianParas====" + liaojianParas);

  inlandLiaojianMeandateData.put("liaojianHeadData",liaojianHeadData);
  inlandLiaojianMeandateData.put("liaojianParas",liaojianParas);
  return inlandLiaojianMeandateData;
}

common.getTmInlandZujianMeandate = function(queryService,reportService,rows,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source){
	logmsg("=============getTmInlandZujianMeandate============")
// function getTmInlandZujianMeandate(queryService,reportService,rows) {
	var inlandZujianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_zujian_map = common.hashMap();
	var attribute12_zujian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].order_type == '国内组件') {
			if (!attribute12_zujian_map[rows[i].bl_no]) {
				attribute12_zujian_map[rows[i].bl_no] = rows[i];
				attribute12_zujian_str = getBlNoStr(attribute12_zujian_str,rows[i].bl_no);
			}
		}else {
			throw '请勾选国内组件运单';
		}
	}
	logmsg("====attribute12_zujian_map====" + attribute12_zujian_map);
	logmsg("====attribute12_zujian_str====" + attribute12_zujian_str);
	// 2、按提单号分别查询数据
		var zujianLineMap = common.hashMap();
		var zujianShipLineMap = common.hashMap();
		var zujianHeadData = common.arrayList();
		// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
		// TO_CHAR(MIN(BS.early_pickup_date) + 1/3,'YYYY-mm-dd') AS PICKUP_DATE,
		var zujianHeadDataSql = "SELECT BS.BL_NO AS ATTRIBUTE12, max(bs.import_license_number) as PICKUP_CONTACT, max(bs.consignee_name) as DELIVERY_CONTACT, max(bs.carrier) as SER_NAME, (case when MAX(bs.channel) = 'COMMON' THEN (MIN(BS.early_pickup_date) + 1 / 3) ELSE TO_DATE(TO_CHAR((MIN(BS.early_pickup_date) + 1 / 3), 'YYYY-MM-DD'), 'YYYY-MM-DD') + 9/24 END) AS PICKUP_DATE, SUM(BS.pallets) AS PALLET_NUM, SUM(BS.weight) as TOTAL_WEIGHT, SUM(BS.volume) as TOTAL_VOLUME, sum(bs.qty) as TOTAL_PCS FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO IN ("+ attribute12_zujian_str +") GROUP BY BS.BL_NO"
		zujianHeadData = queryService.jdbcTemplate.queryForList(zujianHeadDataSql);
		logmsg("====zujianHeadData==1==" + zujianHeadData);
		// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
		// 2023-04-14 scp来的数据，去运单上的数据
		for (var i = 0; i < zujianHeadData.length; i++) {
			zujianHeadData[i].PALLET_NUM = common.isNullOrEmpty(zujianHeadData[i].PALLET_NUM) ? '' : zujianHeadData[i].PALLET_NUM.toString();
			zujianHeadData[i].TOTAL_PCS = common.isNullOrEmpty(zujianHeadData[i].TOTAL_PCS) ? '' : zujianHeadData[i].TOTAL_PCS.toString();
	    zujianHeadData[i].TOTAL_WEIGHT = common.isNullOrEmpty(zujianHeadData[i].TOTAL_WEIGHT) ? new BigDecimal(0) : zujianHeadData[i].TOTAL_WEIGHT;
			zujianHeadData[i].TOTAL_VOLUME = common.isNullOrEmpty(zujianHeadData[i].TOTAL_VOLUME) ? new BigDecimal(0) : zujianHeadData[i].TOTAL_VOLUME;
			zujianHeadData[i].REMARK = '';

	    var sourLocListSql = "select loc1.id,loc1.description from tri_tm_shipment bs left join tri_md_location loc1 on loc1.id = bs.source_location_id where bs.bl_no = '"+ zujianHeadData[i].ATTRIBUTE12 +"' group by loc1.id,loc1.description";
	    var sourLocList = queryService.jdbcTemplate.queryForList(sourLocListSql);
			var destLocListSql = "select loc2.id,loc2.description from tri_tm_shipment bs left join tri_md_location loc2 on loc2.id = bs.dest_location_id where bs.bl_no = '"+ zujianHeadData[i].ATTRIBUTE12 +"' group by loc2.id,loc2.description";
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
            var sour_linkman = common.isNullOrEmpty(sourContactList[j].name) ? '' : sourContactList[j].name;
            var sour_tel = common.isNullOrEmpty(sourContactList[j].phone) ? '' : sourContactList[j].phone;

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

	      if (pickup_addr != '') {
	        zujianHeadData[i].PICKUP_ADDR = pickup_addr;
	      }
	      if (pickup_contact != '' && common.isNullOrEmpty(zujianHeadData[i].PICKUP_CONTACT)) {
	        zujianHeadData[i].PICKUP_CONTACT = pickup_contact;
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
            var dest_linkman = common.isNullOrEmpty(destContactList[j].name) ? '' : destContactList[j].name;
            var dest_tel = common.isNullOrEmpty(destContactList[j].phone) ? '' : destContactList[j].phone;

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

	      if (delivery_addr != '') {
	        zujianHeadData[i].DELIVERY_ADDR = delivery_addr;
	      }
	      if (delivery_contact != '' && common.isNullOrEmpty(zujianHeadData[i].DELIVERY_CONTACT)) {
	        zujianHeadData[i].DELIVERY_CONTACT = delivery_contact;
	      }
	    }
			zujianHeadData[i].PICKUP_ADDR = common.isNullOrEmpty(zujianHeadData[i].PICKUP_ADDR) ? '' : zujianHeadData[i].PICKUP_ADDR;
			zujianHeadData[i].PICKUP_CONTACT = common.isNullOrEmpty(zujianHeadData[i].PICKUP_CONTACT) ? '' : zujianHeadData[i].PICKUP_CONTACT;
			zujianHeadData[i].DELIVERY_ADDR = common.isNullOrEmpty(zujianHeadData[i].DELIVERY_ADDR) ? '' : zujianHeadData[i].DELIVERY_ADDR;
			zujianHeadData[i].DELIVERY_CONTACT = common.isNullOrEmpty(zujianHeadData[i].DELIVERY_CONTACT) ? '' : zujianHeadData[i].DELIVERY_CONTACT;
		}
		logmsg("====zujianHeadData==2==" + zujianHeadData);
		// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
		for (var key in attribute12_zujian_map) {
			logmsg("====key====" + key);
			// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
			// 230302 gaoyang 增加字段：单车片数/型号/功率
			//历史导入 的查询sql
			var zujianShipLineSql = "SELECT SH.SHIPMENT_NO AS SHIPMENT_XID, SH.equipment || ' ' || (case when RG.is_high_speed is null then ''WHEN RG.is_high_speed = '1' then '高速' else '非高速' end) AS VEHICLE_TYPE, SH.truck_no as PLATE_NO, SH.driver_name AS DRIVER_NO, SH.driver_tel AS MOBILE_NO,SH.customer_name AS CUSTOMER, SH.QTY AS TOTAL_PCS, SH.pallets AS PALLET_NUM, NVL((LISTAGG(SH.Combined_Current_Grading, '/') WITHIN GROUP(ORDER BY SH.Combined_Current_Grading)), NVL((LISTAGG(SHL.CURRENT_GRADING, '/') WITHIN GROUP(ORDER BY SHL.CURRENT_GRADING)), '')) AS STALL, SH.term_location_text AS OTHER_REMARK, SH.warehouse_remark AS STORE_REMARK,NVL((LISTAGG(SHL.PRODUCT_CODE, '/') WITHIN GROUP(ORDER BY SHL.PRODUCT_CODE)), '') AS PACKAGED_ITEM,NVL((LISTAGG(SHL.POWER, '/') WITHIN GROUP(ORDER BY SHL.POWER)), '') AS POWER, '1' as FINDSHL, TO_CHAR((SH.early_pickup_date + 1 / 3), 'YYYY-MM-DD') as SH_PICKUP_DATE, SH.FREE_QTY from tri_tm_shipment SH left join tri_tm_basic_rate RG on SH.land_rate_id = RG.ID LEFT JOIN TRI_TM_SHIPMENT_LINE SHL ON SH.ID = SHL.SHIPMENT_ID WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' AND SHL.SCP_DELETED <> 'Y' GROUP BY SH.SHIPMENT_NO,SH.equipment,SH.truck_no,SH.driver_name, SH.driver_tel,SH.customer_name,SH.QTY, SH.pallets,RG.is_high_speed,SH.term_location_text,SH.warehouse_remark,SH.early_pickup_date,SH.FREE_QTY"
			if (isTms5InputData) {
				//新导入方式 的查询sql
				zujianShipLineSql = "SELECT SH.SHIPMENT_NO AS SHIPMENT_XID, SH.equipment || ' ' || (case when RG.is_high_speed is null then ''WHEN RG.is_high_speed = '1' then '高速' else '非高速' end) AS VEHICLE_TYPE, SH.truck_no as PLATE_NO, SH.driver_name AS DRIVER_NO, SH.driver_tel AS MOBILE_NO,SH.customer_name AS CUSTOMER, SH.QTY AS TOTAL_PCS, SH.pallets AS PALLET_NUM, NVL((LISTAGG(SH.Combined_Current_Grading, '/') WITHIN GROUP(ORDER BY SH.Combined_Current_Grading)), '') AS STALL, SH.term_location_text AS OTHER_REMARK, SH.warehouse_remark AS STORE_REMARK,SH.item_goods AS PACKAGED_ITEM,SH.single_power AS POWER, TO_CHAR((SH.early_pickup_date + 1 / 3), 'YYYY-MM-DD') as SH_PICKUP_DATE, SH.FREE_QTY from tri_tm_shipment SH left join tri_tm_basic_rate RG on SH.land_rate_id = RG.ID WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' GROUP BY SH.SHIPMENT_NO,SH.equipment,SH.truck_no,SH.driver_name, SH.driver_tel,SH.customer_name,SH.QTY, SH.pallets,RG.is_high_speed,SH.term_location_text,SH.warehouse_remark,SH.item_goods,SH.single_power,SH.early_pickup_date,SH.FREE_QTY"
			}
			var spBslDataList = common.arrayList();
			var spAndCarrierShipLineData = common.arrayList();
			if (isSpData && isCarrierBulkPlan) {
				//按托调度 且 前端放货 的需要单独获取料号和功率
				var spBslDataSql = "SELECT SHL.PRODUCT_CODE AS GOODS_NAME, max(shl.power) as POWER, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package_type AS PACKING_UNIT FROM TRI_TM_SHIPMENT_LINE SHL LEFT JOIN TRI_TM_SHIPMENT SH ON SH.ID = SHL.SHIPMENT_ID LEFT JOIN TRI_MD_PRODUCT PRD ON PRD.CODE = SHL.PRODUCT_CODE WHERE SH.SHIPMENT_TYPE = '1' AND SHL.SCP_DELETED<>'Y' AND SH.BL_NO = '"+ key +"' GROUP BY SHL.PRODUCT_CODE, SHL.package_type"
				logmsg("==========spBslDataSql========" + spBslDataSql);
				var spBslDataList = queryService.jdbcTemplate.queryForList(spBslDataSql);
				logmsg("==========spBslDataList====1====" + spBslDataList);

				//查询其他无明细的运单信息
				spAndCarrierShipLineSql = "SELECT SH.SHIPMENT_NO AS SHIPMENT_XID, SH.equipment || ' ' || (case when RG.is_high_speed is null then ''WHEN RG.is_high_speed = '1' then '高速' else '非高速' end) AS VEHICLE_TYPE, SH.truck_no as PLATE_NO, SH.driver_name AS DRIVER_NO, SH.driver_tel AS MOBILE_NO,SH.customer_name AS CUSTOMER, SH.QTY AS TOTAL_PCS, SH.pallets AS PALLET_NUM, NVL((LISTAGG(SH.Combined_Current_Grading, '/') WITHIN GROUP(ORDER BY SH.Combined_Current_Grading)), '') AS STALL, SH.term_location_text AS OTHER_REMARK, SH.warehouse_remark AS STORE_REMARK,SH.item_goods AS PACKAGED_ITEM,SH.single_power AS POWER, TO_CHAR((SH.early_pickup_date + 1 / 3), 'YYYY-MM-DD') as SH_PICKUP_DATE,SH.FREE_QTY from tri_tm_shipment SH left join tri_tm_basic_rate RG on SH.land_rate_id = RG.ID WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' and not exists (select 1 from tri_tm_shipment_line where shipment_no = sh.shipment_no) GROUP BY SH.SHIPMENT_NO,SH.equipment,SH.truck_no,SH.driver_name, SH.driver_tel,SH.customer_name,SH.QTY, SH.pallets,RG.is_high_speed,SH.term_location_text,SH.warehouse_remark,SH.item_goods,SH.single_power,SH.early_pickup_date,SH.FREE_QTY"
				logmsg("====spAndCarrierShipLineSql==1==" + spAndCarrierShipLineSql);
				var spAndCarrierShipLineData = queryService.jdbcTemplate.queryForList(spAndCarrierShipLineSql);
				logmsg("====spAndCarrierShipLineData==1==" + spAndCarrierShipLineData);
			}
			logmsg("====zujianShipLineSql==1==" + zujianShipLineSql);
			var zujianShipLineData = queryService.jdbcTemplate.queryForList(zujianShipLineSql);
			logmsg("====zujianShipLineData==1==" + zujianShipLineData);
			zujianShipLineData.addAll(spAndCarrierShipLineData)
			for (var j = 0; j < zujianShipLineData.length; j++) {
				// 去重
				var shipment_no = zujianShipLineData[j].SHIPMENT_XID;
				var store_remark = zujianShipLineData[j].STORE_REMARK;
				if (common.isNullOrEmpty(store_remark) || store_remark == 'null' || store_remark == 'NULL') {
					var distinct_store_sql = "select (source_location_name||'_'||sum(pallets)) as store from tri_tm_shipment_line where shipment_no = '"+ shipment_no +"' AND SCP_DELETED<>'Y' group by source_location_name";
					if (isTms5InputData || (isCarrierBulkPlan && zujianShipLineData[j].FINDSHL != '1')) {
						distinct_store_sql = "select (source_location_name||'_'||sum(pallets)) as store from TRI_TM_SHIPMENT where shipment_no = '"+ shipment_no +"' group by source_location_name";
					}
					var distinct_store_list = queryService.jdbcTemplate.queryForList(distinct_store_sql);
					if (distinct_store_list.size() > 0) {
						for (var k = 0; k < distinct_store_list.length; k++) {
							if (k==0) {
								zujianShipLineData[j].STORE_REMARK = distinct_store_list[k].store;
							}else {
								zujianShipLineData[j].STORE_REMARK = zujianShipLineData[j].STORE_REMARK + '/' + distinct_store_list[k].store;
							}
						}
					}else {
						zujianShipLineData[j].STORE_REMARK = '';
					}
				}
				if (spBslDataList.length > 0) {
					zujianShipLineData[j].PACKAGED_ITEM = spBslDataList[0].GOODS_NAME;
					zujianShipLineData[j].POWER = spBslDataList[0].POWER;
				}
				if (!common.isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM)) {
					var distinct_type_list = zujianShipLineData[j].PACKAGED_ITEM.toString().split('/');
					var set = new java.util.HashSet();
					distinct_type_list.forEach(function (distinct_type) {
			        set.add(distinct_type);
			    })
					var packaged_item = ''
					set.forEach(function(setr){
						if (packaged_item == '') {
							packaged_item = setr;
						}else {
							packaged_item = packaged_item + '/' + setr
						}
					})
					zujianShipLineData[j].PACKAGED_ITEM = (packaged_item == '') ? zujianShipLineData[j].PACKAGED_ITEM : packaged_item;
				}
				if (!common.isNullOrEmpty(zujianShipLineData[j].POWER)) {
					var distinct_power_list = zujianShipLineData[j].POWER.toString().split('/');
					var set = new java.util.HashSet();
					distinct_power_list.forEach(function (distinct_power) {
							set.add(distinct_power);
					})
					var power = ''
					set.forEach(function(setr){
						if (power == '') {
							power = setr;
						}else {
							power = power + '/' + setr
						}
					})
					zujianShipLineData[j].POWER = (power == '') ? zujianShipLineData[j].POWER.toString() : power.toString();
					logmsg("power=======1====" + power);
				}else {
					zujianShipLineData[j].POWER = ''
					logmsg("power=======2====" + power);
				}
				if (!common.isNullOrEmpty(zujianShipLineData[j].STALL)) {
					var distinct_stall_list = zujianShipLineData[j].STALL.toString().split('/');
					var set = new java.util.HashSet();
					distinct_stall_list.forEach(function (distinct_stall) {
							set.add(distinct_stall);
					})
					var stall = ''
					set.forEach(function(setr){
						if (stall == '') {
							stall = setr;
						}else {
							stall = stall + '/' + setr
						}
					})
					zujianShipLineData[j].STALL = (stall == '') ? zujianShipLineData[j].STALL : stall;
				}
				//车牌为空则转成string
				zujianShipLineData[j].DRIVER_NO = common.isNullOrEmpty(zujianShipLineData[j].DRIVER_NO) ? '' : zujianShipLineData[j].DRIVER_NO;
				zujianShipLineData[j].MOBILE_NO = common.isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? '' : zujianShipLineData[j].MOBILE_NO;
				zujianShipLineData[j].DRIVER_MSG = common.isNullOrEmpty(zujianShipLineData[j].DRIVER_NO) ? (common.isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? ' ' : '手机:'+zujianShipLineData[j].MOBILE_NO) : (zujianShipLineData[j].DRIVER_NO + (common.isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? '' : '\n手机:'+zujianShipLineData[j].MOBILE_NO));
				logmsg("===========zujianShipLineData[j].DRIVER_MSG=======" + zujianShipLineData[j].DRIVER_MSG);

				zujianShipLineData[j].SH_PICKUP_DATE = key + (common.isNullOrEmpty(zujianShipLineData[j].SH_PICKUP_DATE) ? ' ' : ('\n'+zujianShipLineData[j].SH_PICKUP_DATE))

				if (!common.isNullOrEmpty(zujianShipLineData[j].FREE_QTY) && zujianShipLineData[j].FREE_QTY > 0) {
					zujianShipLineData[j].OTHER_REMARK = '免费片数:' + zujianShipLineData[j].FREE_QTY + ';' + (!common.isNullOrEmpty(zujianShipLineData[j].OTHER_REMARK) ? ('\n其他备注：' + zujianShipLineData[j].OTHER_REMARK) : '')
				}
				zujianShipLineData[j].OTHER_REMARK =  (common.isNullOrEmpty(zujianShipLineData[j].OTHER_REMARK) ? ' ' : (zujianShipLineData[j].OTHER_REMARK));
				zujianShipLineData[j].put("attribute12",key);
			}
			logmsg("====zujianShipLineData==2==" + zujianShipLineData);
			var zujianShipLineDataSource = new ListMapDataSource(zujianShipLineData);
			zujianShipLineMap.put(key, zujianShipLineDataSource);
			// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
			var zujianLineData = common.arrayList();
			if (spBslDataList.length > 0) {
				zujianLineData = spBslDataList
			}else {
				var zujianLineSql = "SELECT SHL.PRODUCT_CODE AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package_type AS PACKING_UNIT FROM TRI_TM_SHIPMENT_LINE SHL LEFT JOIN TRI_TM_SHIPMENT SH ON SH.ID = SHL.SHIPMENT_ID LEFT JOIN TRI_MD_PRODUCT PRD ON PRD.CODE = SHL.PRODUCT_CODE WHERE SH.SHIPMENT_TYPE = '1' AND SHL.SCP_DELETED<>'Y' AND SH.BL_NO = '"+ key +"' GROUP BY SHL.PRODUCT_CODE, SHL.package_type"
				// var zujianLineSql = "SELECT PI.PACKAGED_ITEM_XID AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package AS PACKING_UNIT FROM TRI_SHIPMENT_LINE SHL LEFT JOIN SHIPMENT SH ON SH.SHIPMENT_GID = SHL.SHIPMENT_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = SHL.PACKAGED_ITEM_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SHL.PACKAGED_ITEM_XID <> 'DEFAULT' AND SHL.SCP_DELETED<>'Y' AND SH.ATTRIBUTE12 = '"+ key +"' GROUP BY PI.PACKAGED_ITEM_XID, SHL.package";
				if (isTms5InputData) {
					zujianLineSql = "SELECT SH.ITEM_GOODS AS GOODS_NAME, SUM(SH.PALLETS) AS PALLET_NUM, SUM(SH.QTY) AS TOTAL_PCS, SUM(SH.FREE_QTY) AS FREE_PCS, SUM(SH.WEIGHT) AS PALLET_WEIGHT, SUM(SH.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SH.lwh_per_pallets AS PACKING_UNIT FROM TRI_TM_SHIPMENT SH WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' GROUP BY SH.ITEM_GOODS, SH.lwh_per_pallets"
				}
				logmsg("==========zujianLineSql========" + zujianLineSql);
				zujianLineData = queryService.jdbcTemplate.queryForList(zujianLineSql);
			}
			logmsg("==========zujianLineData====1====" + zujianLineData);
			var total_pallet_weight = 0;
			var total_pallet_volume = 0;
			for (var j = 0; j < zujianLineData.length; j++) {
				zujianLineData[j].PALLET_NUM = common.isNullOrEmpty(zujianLineData[j].PALLET_NUM) ? '0' : zujianLineData[j].PALLET_NUM.toString();
				zujianLineData[j].TOTAL_PCS = common.isNullOrEmpty(zujianLineData[j].TOTAL_PCS) ? '0' : zujianLineData[j].TOTAL_PCS.toString();
				zujianLineData[j].FREE_PCS = common.isNullOrEmpty(zujianLineData[j].FREE_PCS) ? '0' : zujianLineData[j].FREE_PCS.toString();
				// logmsg("==========zujianLineData[j].TOTAL_PCS=====1===" + zujianLineData[j].TOTAL_PCS);
				// logmsg("==========zujianLineData[j].FREE_PCS========" + zujianLineData[j].FREE_PCS);
				zujianLineData[j].TOTAL_PCS = (zujianLineData[j].TOTAL_PCS - zujianLineData[j].FREE_PCS).toString();
				// logmsg("==========zujianLineData[j].TOTAL_PCS=====2===" + zujianLineData[j].TOTAL_PCS);
				zujianLineData[j].put("attribute12",key);
				//查询长宽高、大小包装
				if (rows[0].business_type != 'RMA业务') {
					var hwl_sql = "select PKG.PKG_LENGTH, PKG.PKG_WIDTH, PKG.PKG_HEIGHT, PKG.PKG_WEIGHT from tri_md_sku_package_v PKG where sku = '"+ zujianLineData[j].GOODS_NAME +"'";
					var hwl_list = queryService.jdbcTemplate.queryForList(hwl_sql);
					if (hwl_list.length > 0) {
						var max_weight = 0;
						var max_length = 0;
						var max_width = 0;
						var max_height = 0;
						for (var i = 0; i < hwl_list.length; i++) {
							max_weight = (max_weight < hwl_list[i].PKG_WEIGHT) ? hwl_list[i].PKG_WEIGHT : max_weight;
							max_length = (max_length < hwl_list[i].PKG_LENGTH) ? hwl_list[i].PKG_LENGTH : max_length;
							max_width = (max_width < hwl_list[i].PKG_WIDTH) ? hwl_list[i].PKG_WIDTH : max_width;
							max_height = (max_height < hwl_list[i].PKG_HEIGHT) ? hwl_list[i].PKG_HEIGHT : max_height;
						}
						zujianLineData[j].PALLET_WEIGHT = new BigDecimal(max_weight);
						zujianLineData[j].PALLET_LENGTH = new BigDecimal(max_length);
						zujianLineData[j].PALLET_WIDTH = new BigDecimal(max_width);
						zujianLineData[j].PALLET_HEIGHT = new BigDecimal(max_height);
						zujianLineData[j].PALLET_VOLUME = new BigDecimal((parseFloat(max_length * max_width * max_height)/1000000000).toFixed(4));
						total_pallet_weight = total_pallet_weight + zujianLineData[j].PALLET_WEIGHT*zujianLineData[j].PALLET_NUM;
						total_pallet_volume = total_pallet_volume + zujianLineData[j].PALLET_VOLUME*zujianLineData[j].PALLET_NUM;
					}else {
						//检查是否运单上是否存在长宽高
						if (!common.isNullOrEmpty(zujianLineData[j].PACKING_UNIT)) {
							var lwh_per_pallets_list = zujianLineData[j].PACKING_UNIT.toString().split('*');
							if (lwh_per_pallets_list.length == 3) {
								zujianLineData[j].PACKING_LENGTH = lwh_per_pallets_list[0];
								zujianLineData[j].PACKING_WIDTH = lwh_per_pallets_list[1];
								zujianLineData[j].PACKING_HEIGHT = lwh_per_pallets_list[2];
							}
						}
					}
				}
			}
			zujianHeadData[0].TOTAL_WEIGHT = new BigDecimal(common.isNullOrEmpty(total_pallet_weight) ? 0 : total_pallet_weight);
			zujianHeadData[0].TOTAL_VOLUME = new BigDecimal(common.isNullOrEmpty(total_pallet_volume) ? 0 : parseFloat(total_pallet_volume).toFixed(4));
			var lineDataSource = new ListMapDataSource(zujianLineData);
			zujianLineMap.put(key, lineDataSource);
		}
		logmsg("==========zujianLineMap========" + zujianLineMap);
	// 3、获取报表文件、构造数据
	var zujianParas = common.hashMap();

	var inland_zujian_shipline = reportService.getJasperReport("inland_zujian_shipline");//文件名
	zujianParas.put("inland_zujian_shipline",inland_zujian_shipline);
	zujianParas.put("inland_zujian_shipline_data",zujianShipLineMap);
	var inland_zujian_line = reportService.getJasperReport("inland_zujian_line");//文件名
	zujianParas.put("inland_zujian_line",inland_zujian_line);
	zujianParas.put("inland_zujian_line_data",zujianLineMap);
	logmsg("====zujianParas====" + zujianParas);

	inlandZujianMeandateData.put("zujianHeadData",zujianHeadData);
	inlandZujianMeandateData.put("zujianParas",zujianParas);
	return inlandZujianMeandateData;
}

common.getTmInlandLiaojianMeandate = function(queryService,reportService,rows,isCarrierBulkPlan, isSpData, isTms4InputData, isTms5InputData, data_source){
	logmsg("=============getTmInlandLiaojianMeandate============")
// function getTmInlandLiaojianMeandate(queryService,reportService,rows) {
	var inlandLiaojianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_liaojian_map = common.hashMap();
	var attribute12_liaojian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].order_type.indexOf("国内")>=0) {
			if (!attribute12_liaojian_map[rows[i].bl_no]) {
				attribute12_liaojian_map[rows[i].bl_no] = rows[i];
				attribute12_liaojian_str = getBlNoStr(attribute12_liaojian_str,rows[i].bl_no);
			}
		}else {
			throw '请勾选国内料件运输计划';
		}
	}
	logmsg("====attribute12_liaojian_map====" + attribute12_liaojian_map);
	logmsg("====attribute12_liaojian_str====" + attribute12_liaojian_str);
	// 2、按提单号分别查询数据
	var liaojianLineMap = common.hashMap();
	var liaojianShipLineMap = common.hashMap();
	var liaojianHeadData = common.arrayList();
	// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
	// 2023-03-02 gaoyang 料件-备注字段取订单导入时的订单备注信息--SPT.ATTRIBUTE14 AS REMARK
	var liaojianHeadDataSql = "SELECT BS.BL_NO AS ATTRIBUTE12, max(bs.warehouse_remark) as REMARK, max(bs.import_license_number) as PICKUP_CONTACT, max(bs.consignee_name) as DELIVERY_CONTACT, max(bs.carrier) as SER_NAME, (case when MAX(bs.channel) = 'COMMON' THEN (MIN(BS.early_pickup_date) + 1 / 3) ELSE TO_DATE(TO_CHAR((MIN(BS.early_pickup_date) + 1 / 3), 'YYYY-MM-DD'), 'YYYY-MM-DD') + 9/24 END) AS PICKUP_DATE, SUM(BS.pallets) AS PALLET_NUM, SUM(BS.weight) as TOTAL_WEIGHT, SUM(BS.volume) as TOTAL_VOLUME, sum(bs.qty) as TOTAL_PCS FROM TRI_TM_SHIPMENT BS WHERE BS.BL_NO IN ("+ attribute12_liaojian_str +") GROUP BY BS.BL_NO"

	// var liaojianHeadDataSql = "SELECT SPT.ATTRIBUTE12,NVL(SPT.ATTRIBUTE14,' ') AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_liaojian_str +") AND ROWNUM <= 1";
	liaojianHeadData = queryService.jdbcTemplate.queryForList(liaojianHeadDataSql);
	logmsg("====liaojianHeadData====" + liaojianHeadData);
	// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
	// 2023-04-14 scp来的数据，去运单上的数据
	for (var i = 0; i < liaojianHeadData.length; i++) {
		liaojianHeadData[i].PALLET_NUM = common.isNullOrEmpty(liaojianHeadData[i].PALLET_NUM) ? '' : liaojianHeadData[i].PALLET_NUM.toString();
		liaojianHeadData[i].TOTAL_PCS = common.isNullOrEmpty(liaojianHeadData[i].TOTAL_PCS) ? '' : liaojianHeadData[i].TOTAL_PCS.toString();
    liaojianHeadData[i].TOTAL_WEIGHT = common.isNullOrEmpty(liaojianHeadData[i].TOTAL_WEIGHT) ? new BigDecimal(0) : liaojianHeadData[i].TOTAL_WEIGHT;
		liaojianHeadData[i].TOTAL_VOLUME = common.isNullOrEmpty(liaojianHeadData[i].TOTAL_VOLUME) ? new BigDecimal(0) : liaojianHeadData[i].TOTAL_VOLUME;
		liaojianHeadData[i].REMARK = common.isNullOrEmpty(liaojianHeadData[i].REMARK) ? '' : liaojianHeadData[i].REMARK.toString();

    var sourLocListSql = "select loc1.id,loc1.description from tri_tm_shipment bs left join tri_md_location loc1 on loc1.id = bs.source_location_id where bs.bl_no = '"+ liaojianHeadData[i].ATTRIBUTE12 +"' group by loc1.id,loc1.description";
    var sourLocList = queryService.jdbcTemplate.queryForList(sourLocListSql);
		var destLocListSql = "select loc2.id,loc2.description from tri_tm_shipment bs left join tri_md_location loc2 on loc2.id = bs.dest_location_id where bs.bl_no = '"+ liaojianHeadData[i].ATTRIBUTE12 +"' group by loc2.id,loc2.description";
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
          var sour_linkman = common.isNullOrEmpty(sourContactList[j].name) ? '' : sourContactList[j].name;
          var sour_tel = common.isNullOrEmpty(sourContactList[j].phone) ? '' : sourContactList[j].phone;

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

      if (pickup_addr != '') {
        liaojianHeadData[i].PICKUP_ADDR = pickup_addr;
      }
      if (pickup_contact != '' && common.isNullOrEmpty(liaojianHeadData[i].PICKUP_CONTACT)) {
        liaojianHeadData[i].PICKUP_CONTACT = pickup_contact;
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
          var dest_linkman = common.isNullOrEmpty(destContactList[j].name) ? '' : destContactList[j].name;
          var dest_tel = common.isNullOrEmpty(destContactList[j].phone) ? '' : destContactList[j].phone;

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

      if (delivery_addr != '') {
        liaojianHeadData[i].DELIVERY_ADDR = delivery_addr;
      }
      if (delivery_contact != '' && common.isNullOrEmpty(liaojianHeadData[i].DELIVERY_CONTACT)) {
        liaojianHeadData[i].DELIVERY_CONTACT = delivery_contact;
      }
    }
		liaojianHeadData[i].PICKUP_ADDR = common.isNullOrEmpty(liaojianHeadData[i].PICKUP_ADDR) ? '' : liaojianHeadData[i].PICKUP_ADDR;
		liaojianHeadData[i].PICKUP_CONTACT = common.isNullOrEmpty(liaojianHeadData[i].PICKUP_CONTACT) ? '' : liaojianHeadData[i].PICKUP_CONTACT;
		liaojianHeadData[i].DELIVERY_ADDR = common.isNullOrEmpty(liaojianHeadData[i].DELIVERY_ADDR) ? '' : liaojianHeadData[i].DELIVERY_ADDR;
		liaojianHeadData[i].DELIVERY_CONTACT = common.isNullOrEmpty(liaojianHeadData[i].DELIVERY_CONTACT) ? '' : liaojianHeadData[i].DELIVERY_CONTACT;
	}
	// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
	for (var key in attribute12_liaojian_map) {
		logmsg("====key====" + key);
		// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
		// NVL((LISTAGG(SHL.PRODUCT_CODE, '/') WITHIN GROUP(ORDER BY SHL.PRODUCT_CODE)), '') AS PACKAGED_ITEM
		var liaojianShipLineSql = "SELECT SH.SHIPMENT_NO AS SHIPMENT_XID, SH.equipment || ' ' || (case when RG.is_high_speed is null then ''WHEN RG.is_high_speed = '1' then '高速' else '非高速' end) AS VEHICLE_TYPE, SH.truck_no as PLATE_NO, SH.driver_name AS DRIVER_NO, SH.driver_tel AS MOBILE_NO,SH.customer_name AS CUSTOMER, SH.QTY AS TOTAL_PCS, SH.pallets AS PALLET_NUM, SH.term_location_text AS OTHER_REMARK,max(SHL.PRODUCT_CODE) AS PACKAGED_ITEM, NVL((LISTAGG(SH.source_location_name, '/') WITHIN GROUP(ORDER BY SH.source_location_name)), '') AS SOURCE_LOCATION, NVL((LISTAGG(SH.dest_location_name, '/') WITHIN GROUP(ORDER BY SH.dest_location_name)), '') AS DESTINATION_LOCATION, TO_CHAR((SH.early_pickup_date + 1 / 3), 'YYYY-MM-DD HH24') as SH_PICKUP_DATE from tri_tm_shipment SH left join tri_tm_basic_rate RG on SH.land_rate_id = RG.ID LEFT JOIN TRI_TM_SHIPMENT_LINE SHL ON SH.ID = SHL.SHIPMENT_ID WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' AND SHL.SCP_DELETED <> 'Y' GROUP BY SH.SHIPMENT_NO,SH.equipment,SH.truck_no,SH.driver_name, SH.driver_tel,SH.customer_name,SH.QTY, SH.pallets,RG.is_high_speed, SH.term_location_text,SH.early_pickup_date"
		if (isTms5InputData) {
			liaojianShipLineSql = "SELECT SH.SHIPMENT_NO AS SHIPMENT_XID, SH.equipment || ' ' || (case when RG.is_high_speed is null then ''WHEN RG.is_high_speed = '1' then '高速' else '非高速' end) AS VEHICLE_TYPE, SH.truck_no as PLATE_NO, SH.driver_name AS DRIVER_NO, SH.driver_tel AS MOBILE_NO,SH.customer_name AS CUSTOMER, SH.QTY AS TOTAL_PCS, SH.pallets AS PALLET_NUM, SH.term_location_text AS OTHER_REMARK,SH.item_goods AS PACKAGED_ITEM, NVL((LISTAGG(SH.source_location_name, '/') WITHIN GROUP(ORDER BY SH.source_location_name)), '') AS SOURCE_LOCATION, NVL((LISTAGG(SH.dest_location_name, '/') WITHIN GROUP(ORDER BY SH.dest_location_name)), '') AS DESTINATION_LOCATION, TO_CHAR((SH.early_pickup_date + 1 / 3), 'YYYY-MM-DD HH24') as SH_PICKUP_DATE from tri_tm_shipment SH left join tri_tm_basic_rate RG on SH.land_rate_id = RG.ID LEFT JOIN TRI_TM_SHIPMENT_LINE SHL ON SH.ID = SHL.SHIPMENT_ID WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' GROUP BY SH.SHIPMENT_NO,SH.equipment,SH.truck_no,SH.driver_name, SH.driver_tel,SH.customer_name,SH.QTY, SH.pallets,RG.is_high_speed, SH.term_location_text,SH.item_goods,SH.early_pickup_date"
		}
		logmsg("====liaojianShipLineSql==1==" + liaojianShipLineSql);
		var liaojianShipLineData = queryService.jdbcTemplate.queryForList(liaojianShipLineSql);
		logmsg("====liaojianShipLineData==1==" + liaojianShipLineData);
		for (var j = 0; j < liaojianShipLineData.length; j++) {
			liaojianShipLineData[j].DRIVER_NO = common.isNullOrEmpty(liaojianShipLineData[j].DRIVER_NO) ? '' : liaojianShipLineData[j].DRIVER_NO;
			liaojianShipLineData[j].MOBILE_NO = common.isNullOrEmpty(liaojianShipLineData[j].MOBILE_NO) ? '' : liaojianShipLineData[j].MOBILE_NO;
			liaojianShipLineData[j].DRIVER_MSG = common.isNullOrEmpty(liaojianShipLineData[j].DRIVER_NO) ? (common.isNullOrEmpty(liaojianShipLineData[j].MOBILE_NO) ? ' ' : '手机:'+liaojianShipLineData[j].MOBILE_NO) : (liaojianShipLineData[j].DRIVER_NO + (common.isNullOrEmpty(liaojianShipLineData[j].MOBILE_NO) ? '' : '\n手机:'+liaojianShipLineData[j].MOBILE_NO));
			logmsg("===========liaojianShipLineData[j].DRIVER_MSG=======" + liaojianShipLineData[j].DRIVER_MSG);

			liaojianShipLineData[j].SH_PICKUP_DATE = key + (common.isNullOrEmpty(liaojianShipLineData[j].SH_PICKUP_DATE) ? ' ' : ('\n'+liaojianShipLineData[j].SH_PICKUP_DATE+'点'))

			liaojianShipLineData[j].OTHER_REMARK =  (common.isNullOrEmpty(liaojianShipLineData[j].OTHER_REMARK) ? ' ' : (liaojianShipLineData[j].OTHER_REMARK));
			// 去重
			if (!common.isNullOrEmpty(liaojianShipLineData[j].SOURCE_LOCATION)) {
				var distinct_sour_list = liaojianShipLineData[j].SOURCE_LOCATION.toString().split('/');
				var set = new java.util.HashSet();
				distinct_sour_list.forEach(function (distinct_sour) {
						set.add(distinct_sour);
				})
				var source_location = ''
				set.forEach(function(setr){
					if (source_location == '') {
						source_location = setr;
					}else {
						source_location = source_location + '/' + setr
					}
				})
				liaojianShipLineData[j].SOURCE_LOCATION = (source_location == '') ? liaojianShipLineData[j].SOURCE_LOCATION : source_location;
			}
			if (!common.isNullOrEmpty(liaojianShipLineData[j].DESTINATION_LOCATION)) {
				var distinct_dest_list = liaojianShipLineData[j].DESTINATION_LOCATION.toString().split('/');
				var set = new java.util.HashSet();
				distinct_dest_list.forEach(function (distinct_dest) {
						set.add(distinct_dest);
				})
				var destination_location = ''
				set.forEach(function(setr){
					if (destination_location == '') {
						destination_location = setr;
					}else {
						destination_location = destination_location + '/' + setr
					}
				})
				liaojianShipLineData[j].DESTINATION_LOCATION = (destination_location == '') ? liaojianShipLineData[j].DESTINATION_LOCATION : destination_location;
			}
			liaojianShipLineData[j].put("attribute12",key);
		}
		var liaojianShipLineDataSource = new ListMapDataSource(liaojianShipLineData);
		liaojianShipLineMap.put(key, liaojianShipLineDataSource);
		// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
		var liaojianLineSql = "SELECT SHL.PRODUCT_CODE AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package_type AS PACKING_UNIT FROM TRI_TM_SHIPMENT_LINE SHL LEFT JOIN TRI_TM_SHIPMENT SH ON SH.ID = SHL.SHIPMENT_ID LEFT JOIN TRI_MD_PRODUCT PRD ON PRD.CODE = SHL.PRODUCT_CODE WHERE SH.SHIPMENT_TYPE = '1' AND SHL.SCP_DELETED<>'Y' AND SH.BL_NO = '"+ key +"' GROUP BY SHL.PRODUCT_CODE, SHL.package_type"
		if (isTms5InputData) {
			liaojianLineSql = "SELECT SH.ITEM_GOODS AS GOODS_NAME, SUM(SH.PALLETS) AS PALLET_NUM, SUM(SH.QTY) AS TOTAL_PCS, SUM(SH.FREE_QTY) AS FREE_PCS, SUM(SH.WEIGHT_PER_PALLETS) AS PALLET_WEIGHT, SUM(SH.VOLUME_PER_PALLETS) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, max(SH.LWH_PER_PALLETS) AS PACKING_UNIT FROM TRI_TM_SHIPMENT SH WHERE SH.SHIPMENT_TYPE = '1' AND SH.BL_NO = '"+ key +"' GROUP BY SH.ITEM_GOODS"
		}
		logmsg("==========liaojianLineSql========" + liaojianLineSql);
		var liaojianLineData = queryService.jdbcTemplate.queryForList(liaojianLineSql);
		logmsg("==========liaojianLineData====1====" + liaojianLineData);
		var total_pallet_weight = 0;
		var total_pallet_volume = 0;
		for (var j = 0; j < liaojianLineData.length; j++) {
			liaojianLineData[j].PALLET_NUM = common.isNullOrEmpty(liaojianLineData[j].PALLET_NUM) ? '0' : liaojianLineData[j].PALLET_NUM.toString();
			// liaojianLineData[j].TOTAL_PCS = common.isNullOrEmpty(liaojianLineData[j].TOTAL_PCS) ? '0' : liaojianLineData[j].TOTAL_PCS.toString();
			// liaojianLineData[j].FREE_PCS = common.isNullOrEmpty(liaojianLineData[j].FREE_PCS) ? '0' : liaojianLineData[j].FREE_PCS.toString();
			liaojianLineData[j].put("attribute12",key);
			//查询长宽高、大小包装
			if (rows[0].business_type != 'RMA业务') {
				var hwl_sql = "select PKG.PKG_LENGTH, PKG.PKG_WIDTH, PKG.PKG_HEIGHT, PKG.PKG_WEIGHT from tri_md_sku_package_v PKG where sku = '"+ liaojianLineData[j].GOODS_NAME +"'";
				var hwl_list = queryService.jdbcTemplate.queryForList(hwl_sql);
				if (hwl_list.length > 0) {
					var max_weight = 0;
					var max_length = 0;
					var max_width = 0;
					var max_height = 0;
					for (var i = 0; i < hwl_list.length; i++) {
						max_weight = (max_weight < hwl_list[i].PKG_WEIGHT) ? hwl_list[i].PKG_WEIGHT : max_weight;
						max_length = (max_length < hwl_list[i].PKG_LENGTH) ? hwl_list[i].PKG_LENGTH : max_length;
						max_width = (max_width < hwl_list[i].PKG_WIDTH) ? hwl_list[i].PKG_WIDTH : max_width;
						max_height = (max_height < hwl_list[i].PKG_HEIGHT) ? hwl_list[i].PKG_HEIGHT : max_height;
					}
					liaojianLineData[j].PALLET_WEIGHT = new BigDecimal(max_weight);
					liaojianLineData[j].PALLET_LENGTH = new BigDecimal(max_length);
					liaojianLineData[j].PALLET_WIDTH = new BigDecimal(max_width);
					liaojianLineData[j].PALLET_HEIGHT = new BigDecimal(max_height);
					liaojianLineData[j].PALLET_VOLUME = new BigDecimal((parseFloat(max_length * max_width * max_height)/1000000000).toFixed(4));
					total_pallet_weight = total_pallet_weight + liaojianLineData[j].PALLET_WEIGHT*liaojianLineData[j].PALLET_NUM;
					total_pallet_volume = total_pallet_volume + liaojianLineData[j].PALLET_VOLUME*liaojianLineData[j].PALLET_NUM;
				}else {
					//检查是否运单上是否存在长宽高
					if (!common.isNullOrEmpty(liaojianLineData[j].PACKING_UNIT)) {
						var lwh_per_pallets_list = liaojianLineData[j].PACKING_UNIT.toString().split('*');
						if (lwh_per_pallets_list.length == 3) {
							liaojianLineData[j].PALLET_LENGTH = new BigDecimal(lwh_per_pallets_list[0]);
							liaojianLineData[j].PALLET_WIDTH = new BigDecimal(lwh_per_pallets_list[1]);
							liaojianLineData[j].PALLET_HEIGHT = new BigDecimal(lwh_per_pallets_list[2]);
							liaojianLineData[j].PALLET_VOLUME = (!common.isNullOrEmpty(liaojianLineData[j].PALLET_VOLUME) ? liaojianLineData[j].PALLET_VOLUME : new BigDecimal((parseFloat(liaojianLineData[j].PALLET_LENGTH * liaojianLineData[j].PALLET_WIDTH * liaojianLineData[j].PALLET_HEIGHT)/1000000000).toFixed(4)));
							total_pallet_weight = total_pallet_weight + liaojianLineData[j].PALLET_WEIGHT*liaojianLineData[j].PALLET_NUM;
							total_pallet_volume = total_pallet_volume + liaojianLineData[j].PALLET_VOLUME*liaojianLineData[j].PALLET_NUM;
						}
					}
				}
			}
		}
		liaojianHeadData[0].TOTAL_WEIGHT = new BigDecimal(common.isNullOrEmpty(total_pallet_weight) ? 0 : total_pallet_weight);
		liaojianHeadData[0].TOTAL_VOLUME = new BigDecimal(common.isNullOrEmpty(total_pallet_volume) ? 0 : parseFloat(total_pallet_volume).toFixed(4));
		var lineDataSource = new ListMapDataSource(liaojianLineData);
		liaojianLineMap.put(key, lineDataSource);
	}
  // 3、获取报表文件、构造数据
  var liaojianParas = common.hashMap();

  var inland_liaojian_shipline = reportService.getJasperReport("inland_liaojian_shipline");//文件名
  liaojianParas.put("inland_liaojian_shipline",inland_liaojian_shipline);
  liaojianParas.put("inland_liaojian_shipline_data",liaojianShipLineMap);
  var inland_liaojian_line = reportService.getJasperReport("inland_liaojian_line");//文件名
  liaojianParas.put("inland_liaojian_line",inland_liaojian_line);
  liaojianParas.put("inland_liaojian_line_data",liaojianLineMap);
  logmsg("====liaojianParas====" + liaojianParas);

  inlandLiaojianMeandateData.put("liaojianHeadData",liaojianHeadData);
  inlandLiaojianMeandateData.put("liaojianParas",liaojianParas);
  return inlandLiaojianMeandateData;
}


// common.getTmInlandZujianMeandate = function(queryService,reportService,rows){
// 	throw '暂未开发'
// // function getTmInlandZujianMeandate(queryService,reportService,rows) {
// 	var inlandZujianMeandateData = common.hashMap();
// 	// 1、区分去重提单号，并进行组件和料件分组
// 	var attribute12_zujian_map = common.hashMap();
// 	var attribute12_zujian_str = '';
// 	for (var i = 0; i < rows.length; i++) {
// 		if (rows[i].parcel_zone == '国内组件') {
// 			if (!attribute12_zujian_map[rows[i].attribute12]) {
// 				attribute12_zujian_map[rows[i].attribute12] = rows[i];
// 				attribute12_zujian_str = attribute12Str(attribute12_zujian_str,rows[i].attribute12);
// 			}
// 		}else {
// 			throw '请勾选国内组件运输计划';
// 		}
// 	}
// 	logmsg("====attribute12_zujian_map====" + attribute12_zujian_map);
// 	logmsg("====attribute12_zujian_str====" + attribute12_zujian_str);
// 	// 2、按提单号分别查询数据
// 		var zujianLineMap = common.hashMap();
// 		var zujianShipLineMap = common.hashMap();
// 		var zujianHeadData = common.arrayList();
// 		// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
// 		var zujianHeadDataSql = "SELECT SPT.ATTRIBUTE12,' ' AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_zujian_str +") AND ROWNUM <= 1";
// 		zujianHeadData = queryService.jdbcTemplate.queryForList(zujianHeadDataSql);
// 		logmsg("====zujianHeadData====" + zujianHeadData);
// 		// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
// 		for (var i = 0; i < zujianHeadData.length; i++) {
// 			var zujianHeadOtherDataSql = "SELECT SUM(PALLET_NUM) AS PALLET_NUM,SUM(NVL(PALLET_WEIGHT,0)) AS PALLET_WEIGHT,SUM(NVL(PALLET_VOLUME,0)) AS PALLET_VOLUME,SUM(NVL(TOTAL_WEIGHT,0)) AS TOTAL_WEIGHT, SUM(NVL(TOTAL_VOLUME,0)) AS TOTAL_VOLUME FROM (SELECT distinct NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, ROUND(SU.ATTRIBUTE_NUMBER2, 2) AS PALLET_WEIGHT, ROUND(SU.ATTRIBUTE_NUMBER3, 2) AS PALLET_VOLUME, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER2,2) AS TOTAL_WEIGHT, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER3,2) AS TOTAL_VOLUME, SU.UNIT_LENGTH AS PALLET_LENGTH, SU.UNIT_WIDTH AS PALLET_WIDTH, SU.UNIT_HEIGHT AS PALLET_HEIGHT, PI.ATTRIBUTE3 AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ zujianHeadData[i].attribute12 +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT')";
// 			var zujianHeadOtherData = queryService.jdbcTemplate.queryForList(zujianHeadOtherDataSql);
// 			if (zujianHeadOtherData.size() > 0) {
// 				for (var key in zujianHeadOtherData[0]) {
// 					zujianHeadData[i].put(key,zujianHeadOtherData[0].get(key));
// 				}
// 			}
// 		}
// 		// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
// 		for (var key in attribute12_zujian_map) {
// 			logmsg("====key====" + key);
// 			// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
// 			// 230302 gaoyang 增加字段：单车片数/型号/功率
// 			// var zujianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7)||' '||RG.ATTRIBUTE17   AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TARIFF_ORGANIZATION_NAME AS STALL, SH.ATTRIBUTE14 AS STORE_REMARK, SH.TERM_LOCATION_TEXT AS OTHER_REMARK, NVL((SELECT regexp_replace(listagg(PI.PACKAGED_ITEM_XID, '/') within group(order by PI.PACKAGED_ITEM_XID), '([^/]+)(/\1)*(/|$)', '\1\3') FROM ORDER_RELEASE_LINE ORL LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE PI.PACKAGED_ITEM_XID <> 'DEFAULT' AND ORL.ORDER_RELEASE_GID = ORR.ORDER_RELEASE_GID group by PI.PACKAGED_ITEM_XID),'') AS PACKAGED_ITEM, SH.ATTRIBUTE_NUMBER7 AS POWER FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON  SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SH.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ORR ON ORR.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"'";
// 			var zujianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7)||' '||RG.ATTRIBUTE17   AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TARIFF_ORGANIZATION_NAME AS STALL, SH.ATTRIBUTE14 AS STORE_REMARK, SH.TERM_LOCATION_TEXT AS OTHER_REMARK,  NVL((SELECT REPLACE(ORL.PACKAGED_ITEM_GID,'TRINA.','') FROM ORDER_RELEASE_LINE ORL WHERE ORL.ORDER_RELEASE_GID = ORR.ORDER_RELEASE_GID AND ORL.PACKAGED_ITEM_GID <> 'DEFAULT' AND ROWNUM <= 1),'') AS PACKAGED_ITEM,  NVL((SELECT ORL.ATTRIBUTE5 FROM ORDER_RELEASE_LINE ORL WHERE ORL.ORDER_RELEASE_GID = ORR.ORDER_RELEASE_GID AND ORL.PACKAGED_ITEM_GID <> 'DEFAULT' AND ROWNUM <= 1), '') AS POWER FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON  SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SH.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ORR ON ORR.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"'";
// 			var zujianShipLineData = queryService.jdbcTemplate.queryForList(zujianShipLineSql);
// 			logmsg("====zujianShipLineData====" + zujianShipLineData);
// 			var total_pallet_num = 0;
// 			var total_pcs = 0;
// 			var packaged_item = '';	//用于填充其他无货物的品名
// 			var power_other = '';	//用于填充其他无货物的功率
// 			for (var j = 0; j < zujianShipLineData.length; j++) {
// 				zujianShipLineData[j].put("attribute12",key);
// 				if (!checkNullOrUndefinde(zujianShipLineData[j].PALLET_NUM)) {
// 					total_pallet_num = total_pallet_num + zujianShipLineData[j].PALLET_NUM;
// 				}
// 				if (!checkNullOrUndefinde(zujianShipLineData[j].TOTAL_PCS)) {
// 					total_pcs = total_pcs + zujianShipLineData[j].TOTAL_PCS;
// 				}
// 				// total_pallet_num = total_pallet_num + (checkNullOrUndefinde(zujianShipLineData[j].PALLET_NUM) ? 0 : zujianShipLineData[j].PALLET_NUM);
// 				// total_pcs = total_pcs + (checkNullOrUndefinde(zujianShipLineData[j].TOTAL_PCS) ? 0 : zujianShipLineData[j].TOTAL_PCS);
// 				logmsg("====zujianShipLineData[j].PALLET_NUM====" + zujianShipLineData[j].PALLET_NUM);
// 				logmsg("====zujianShipLineData[j].TOTAL_PCS====" + zujianShipLineData[j].TOTAL_PCS);
// 				logmsg("====total_pallet_num1====" + total_pallet_num);
// 				logmsg("====total_pcs1====" + total_pcs);
// 				logmsg("====zujianShipLineData[j].PACKAGED_ITEM====" + zujianShipLineData[j].PACKAGED_ITEM);
// 				zujianShipLineData[j].POWER = common.isNullOrEmpty(zujianShipLineData[j].POWER) ? '' : zujianShipLineData[j].POWER.toString()
// 				zujianShipLineData[j].STALL = common.isNullOrEmpty(zujianShipLineData[j].STALL) ? '' : zujianShipLineData[j].STALL.toString()
// 				zujianShipLineData[j].PACKAGED_ITEM = common.isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM) ? '' : zujianShipLineData[j].PACKAGED_ITEM.toString();
// 				if (!common.isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM) ) {
// 					packaged_item = zujianShipLineData[j].PACKAGED_ITEM.toString();
// 					power_other = zujianShipLineData[j].POWER.toString();
// 				}
// 			}
// 			// 填充其他无货物的品名
// 			for (var j = 0; j < zujianShipLineData.length; j++) {
// 				zujianShipLineData[j].PACKAGED_ITEM = common.isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM) ? packaged_item : zujianShipLineData[j].PACKAGED_ITEM.toString();
// 				zujianShipLineData[j].POWER = common.isNullOrEmpty(zujianShipLineData[j].POWER) ? power_other : zujianShipLineData[j].POWER.toString();
// 				zujianShipLineData[j].MOBILE_NO = common.isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? ' ' : zujianShipLineData[j].MOBILE_NO;
// 			}
// 			total_pcs = total_pcs.toString();
// 			var free_pcs = 0;
// 			total_pallet_num = total_pallet_num.toString();
// 			var zujianShipLineDataSource = new ListMapDataSource(zujianShipLineData);
// 			zujianShipLineMap.put(key, zujianShipLineDataSource);
// 			// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
// 			var zujianLineSql = "SELECT GOODS_NAME,SUM(PALLET_NUM) AS PALLET_NUM,SUM(PALLET_WEIGHT) AS PALLET_WEIGHT, SUM(PALLET_VOLUME) AS PALLET_VOLUME,SUM(PALLET_LENGTH) AS PALLET_LENGTH, SUM(PALLET_WIDTH) AS PALLET_WIDTH,SUM(PALLET_HEIGHT) AS PALLET_HEIGHT,MAX(PACKING_UNIT) AS PACKING_UNIT FROM (SELECT NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, NVL(ROUND(SU.ATTRIBUTE_NUMBER2, 2),0) AS PALLET_WEIGHT, NVL(ROUND(SU.ATTRIBUTE_NUMBER3, 2),0) AS PALLET_VOLUME, NVL(SU.UNIT_LENGTH,0) AS PALLET_LENGTH, NVL(SU.UNIT_WIDTH,0) AS PALLET_WIDTH, NVL(SU.UNIT_HEIGHT,0) AS PALLET_HEIGHT, NVL(PI.ATTRIBUTE3,'') AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ key +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT') GROUP BY GOODS_NAME";
// 			logmsg("==========zujianLineSql========" + zujianLineSql);
// 			var zujianLineData = queryService.jdbcTemplate.queryForList(zujianLineSql);
// 			logmsg("==========zujianLineData========" + zujianLineData);
// 			for (var j = 0; j < zujianLineData.length; j++) {
// 				zujianLineData[j].put("attribute12",key);
// 				zujianLineData[j].PALLET_NUM = common.isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
// 				zujianLineData[j].TOTAL_PCS = common.isNullOrEmpty(total_pcs) ? 0 : total_pcs;
// 				// 230303 gaoyang 增加免费片数字段，暂无，取0
// 				zujianLineData[j].FREE_PCS = free_pcs.toString();
// 			}
// 			var lineDataSource = new ListMapDataSource(zujianLineData);
// 			zujianLineMap.put(key, lineDataSource);
// 			// 2.3.3、头更新总片数/总托数
// 			for (var j = 0; j < zujianHeadData.length; j++) {
// 				if (zujianHeadData[j].attribute12 == key) {
// 					zujianHeadData[j].PALLET_NUM = common.isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
// 					zujianHeadData[j].TOTAL_PCS = common.isNullOrEmpty(total_pcs) ? 0 : total_pcs;
// 				}
// 			}
// 		}
// 		logmsg("==========zujianLineMap========" + zujianLineMap);
// 	// 3、获取报表文件、构造数据
// 	var zujianParas = common.hashMap();
//
// 	var inland_zujian_shipline = reportService.getJasperReport("inland_zujian_shipline");//文件名
// 	zujianParas.put("inland_zujian_shipline",inland_zujian_shipline);
// 	zujianParas.put("inland_zujian_shipline_data",zujianShipLineMap);
// 	var inland_zujian_line = reportService.getJasperReport("inland_zujian_line");//文件名
// 	zujianParas.put("inland_zujian_line",inland_zujian_line);
// 	zujianParas.put("inland_zujian_line_data",zujianLineMap);
// 	logmsg("====zujianParas====" + zujianParas);
//
// 	inlandZujianMeandateData.put("zujianHeadData",zujianHeadData);
// 	inlandZujianMeandateData.put("zujianParas",zujianParas);
// 	return inlandZujianMeandateData;
// }

// common.getTmInlandLiaojianMeandate = function(queryService,reportService,rows){
// 	throw '暂未开发'
// // function getTmInlandLiaojianMeandate(queryService,reportService,rows) {
// 	var inlandLiaojianMeandateData = common.hashMap();
// 	// 1、区分去重提单号，并进行组件和料件分组
// 	var attribute12_liaojian_map = common.hashMap();
// 	var attribute12_liaojian_str = '';
// 	for (var i = 0; i < rows.length; i++) {
// 		if (rows[i].parcel_zone == '国内料件') {
// 			if (!attribute12_liaojian_map[rows[i].attribute12]) {
// 				attribute12_liaojian_map[rows[i].attribute12] = rows[i];
// 				attribute12_liaojian_str = attribute12Str(attribute12_liaojian_str,rows[i].attribute12);
// 			}
// 		}else {
// 			throw '请勾选国内料件运输计划';
// 		}
// 	}
// 	logmsg("====attribute12_liaojian_map====" + attribute12_liaojian_map);
// 	logmsg("====attribute12_liaojian_str====" + attribute12_liaojian_str);
// 	// 2、按提单号分别查询数据
// 	var liaojianLineMap = common.hashMap();
// 	var liaojianShipLineMap = common.hashMap();
// 	var liaojianHeadData = common.arrayList();
// 	// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
// 	// 2023-03-02 gaoyang 料件-备注字段取订单导入时的订单备注信息--SPT.ATTRIBUTE14 AS REMARK
// 	var liaojianHeadDataSql = "SELECT SPT.ATTRIBUTE12,NVL(SPT.ATTRIBUTE14,' ') AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_liaojian_str +") AND ROWNUM <= 1";
// 	liaojianHeadData = queryService.jdbcTemplate.queryForList(liaojianHeadDataSql);
// 	logmsg("====liaojianHeadData====" + liaojianHeadData);
// 	// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
// 	for (var i = 0; i < liaojianHeadData.length; i++) {
// 		var lioajianHeadOtherDataSql = "SELECT SUM(PALLET_NUM) AS PALLET_NUM,SUM(NVL(PALLET_WEIGHT,0)) AS PALLET_WEIGHT,SUM(NVL(PALLET_VOLUME,0)) AS PALLET_VOLUME,SUM(NVL(TOTAL_WEIGHT,0)) AS TOTAL_WEIGHT, SUM(NVL(TOTAL_VOLUME,0)) AS TOTAL_VOLUME FROM (SELECT distinct NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, ROUND(SU.ATTRIBUTE_NUMBER2, 2) AS PALLET_WEIGHT, ROUND(SU.ATTRIBUTE_NUMBER3, 2) AS PALLET_VOLUME, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER2,2) AS TOTAL_WEIGHT, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER3,2) AS TOTAL_VOLUME, SU.UNIT_LENGTH AS PALLET_LENGTH, SU.UNIT_WIDTH AS PALLET_WIDTH, SU.UNIT_HEIGHT AS PALLET_HEIGHT, PI.ATTRIBUTE3 AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ liaojianHeadData[i].attribute12 +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT')";
// 		var liaojianHeadOtherData = queryService.jdbcTemplate.queryForList(lioajianHeadOtherDataSql);
// 		if (liaojianHeadOtherData.size() > 0) {
// 			for (var key in liaojianHeadOtherData[0]) {
// 				liaojianHeadData[i].put(key,liaojianHeadOtherData[0].get(key));
// 			}
// 		}
// 	}
// 	// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
// 	for (var key in attribute12_liaojian_map) {
// 		logmsg("====key====" + key);
// 		// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
// 		var liaojianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7)||' '||RG.ATTRIBUTE17 AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TARIFF_ORGANIZATION_NAME AS STALL, SH.ATTRIBUTE14 AS STORE_REMARK, SH.TERM_LOCATION_TEXT AS OTHER_REMARK, SOU.LOCATION_XID AS SOURCE_LOCATION, DES.LOCATION_XID AS DESTINATION_LOCATION FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON  SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN LOCATION SOU ON SOU.LOCATION_GID = SH.SOURCE_LOCATION_GID LEFT JOIN LOCATION DES ON DES.LOCATION_GID = SH.DEST_LOCATION_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"'";
// 		var liaojianShipLineData = queryService.jdbcTemplate.queryForList(liaojianShipLineSql);
// 		var total_pallet_num = 0;
// 		var total_pcs = 0;
// 		for (var j = 0; j < liaojianShipLineData.length; j++) {
// 			liaojianShipLineData[j].put("attribute12",key);
// 			if (!checkNullOrUndefinde(liaojianShipLineData[j].PALLET_NUM)) {
// 				total_pallet_num = total_pallet_num + liaojianShipLineData[j].PALLET_NUM;
// 			}
// 			if (!checkNullOrUndefinde(liaojianShipLineData[j].TOTAL_PCS)) {
// 				total_pcs = total_pcs + liaojianShipLineData[j].TOTAL_PCS;
// 			}
// 			// total_pallet_num = total_pallet_num + (checkNullOrUndefinde(liaojianShipLineData[j].PALLET_NUM) ? 0 : liaojianShipLineData[j].PALLET_NUM);
// 			// total_pcs = total_pcs + (checkNullOrUndefinde(liaojianShipLineData[j].TOTAL_PCS) ? 0 : liaojianShipLineData[j].TOTAL_PCS);
// 			logmsg("====liaojianShipLineData[j].PALLET_NUM====" + liaojianShipLineData[j].PALLET_NUM);
// 			logmsg("====liaojianShipLineData[j].TOTAL_PCS====" + liaojianShipLineData[j].TOTAL_PCS);
// 			logmsg("====total_pallet_num1====" + total_pallet_num);
// 			logmsg("====total_pcs1====" + total_pcs);
// 		}
// 		total_pcs = total_pcs.toString();
// 		total_pallet_num = total_pallet_num.toString();
// 		var liaojianShipLineDataSource = new ListMapDataSource(liaojianShipLineData);
// 		liaojianShipLineMap.put(key, liaojianShipLineDataSource);
// 		// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
// 		var liaojianLineSql = "SELECT GOODS_NAME,SUM(PALLET_NUM) AS PALLET_NUM,SUM(PALLET_WEIGHT) AS PALLET_WEIGHT, SUM(PALLET_VOLUME) AS PALLET_VOLUME,SUM(PALLET_LENGTH) AS PALLET_LENGTH, SUM(PALLET_WIDTH) AS PALLET_WIDTH,SUM(PALLET_HEIGHT) AS PALLET_HEIGHT,MAX(PACKING_UNIT) AS PACKING_UNIT FROM (SELECT NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, NVL(ROUND(SU.ATTRIBUTE_NUMBER2, 2),0) AS PALLET_WEIGHT, NVL(ROUND(SU.ATTRIBUTE_NUMBER3, 2),0) AS PALLET_VOLUME, NVL(SU.UNIT_LENGTH,0) AS PALLET_LENGTH, NVL(SU.UNIT_WIDTH,0) AS PALLET_WIDTH, NVL(SU.UNIT_HEIGHT,0) AS PALLET_HEIGHT, NVL(PI.ATTRIBUTE3,'') AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ key +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT') GROUP BY GOODS_NAME";
// 		var liaojianLineData = queryService.jdbcTemplate.queryForList(liaojianLineSql);
// 		for (var j = 0; j < liaojianLineData.length; j++) {
// 			liaojianLineData[j].put("attribute12",key);
// 			liaojianLineData[j].PALLET_NUM = common.isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
// 			liaojianLineData[j].TOTAL_PCS = common.isNullOrEmpty(total_pcs) ? 0 : total_pcs;
// 		}
// 		var lineDataSource = new ListMapDataSource(liaojianLineData);
// 		liaojianLineMap.put(key, lineDataSource);
// 		// 2.3.3、头更新总片数/总托数
// 		for (var j = 0; j < liaojianHeadData.length; j++) {
// 			if (liaojianHeadData[j].attribute12 == key) {
// 				liaojianHeadData[j].PALLET_NUM = common.isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
// 				liaojianHeadData[j].TOTAL_PCS = common.isNullOrEmpty(total_pcs) ? 0 : total_pcs;
// 			}
// 		}
// 	}
//   // 3、获取报表文件、构造数据
//   var liaojianParas = common.hashMap();
//
//   var inland_liaojian_shipline = reportService.getJasperReport("inland_liaojian_shipline");//文件名
//   liaojianParas.put("inland_liaojian_shipline",inland_liaojian_shipline);
//   liaojianParas.put("inland_liaojian_shipline_data",liaojianShipLineMap);
//   var inland_liaojian_line = reportService.getJasperReport("inland_liaojian_line");//文件名
//   liaojianParas.put("inland_liaojian_line",inland_liaojian_line);
//   liaojianParas.put("inland_liaojian_line_data",liaojianLineMap);
//   logmsg("====liaojianParas====" + liaojianParas);
//
//   inlandLiaojianMeandateData.put("liaojianHeadData",liaojianHeadData);
//   inlandLiaojianMeandateData.put("liaojianParas",liaojianParas);
//   return inlandLiaojianMeandateData;
// }
