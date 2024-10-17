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
	common.getLogger("***report4otm.js***").info(msg);
}

// 委托书预览-pdf
httpHandlers.viewInlandMeandate4Otm = function($, httpRequest, httpResponse) {
	logmsg("========viewInlandMeandate4Otm=======")
	var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
	logmsg("========shipment_gid=======" + shipment_gid);
	var result = common.hashMap();
	var data = common.hashMap();

	try {
		var sql = "select attribute12,parcel_zone,order_base_gid from shipment where shipment_gid = '"+ shipment_gid +"'";
		var list = $.queryService.jdbcTemplate.queryForList(sql);
		logmsg("========sql=======" + sql);
		logmsg("========list=======" + list);
		if (list.size() <= 0) {
			throw '运单号有误，请刷新后重试'
		}else {
			if (_isNullOrEmpty(list[0].attribute12)) {
				throw '勾选的运单['+ shipment_gid +']提单号为空'
			}
			var queryService = $.getQueryService();
			var reportService =$.getReportService();

			//校验数据来源：发货通知？订单导入？
			var check_scp = true;
			if (_isNullOrEmpty(list[0].order_base_gid)) {
				check_scp = false;	//无基础订单外键，来源是订单导入，按原来模式查询
			}
			logmsg("========check_scp=======" + check_scp);

			if (list[0].parcel_zone == '国内组件') {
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

				// bos = $.getReportService().getStream("ca_vdr_info_h", 'ca_vdr_info_h', reportData, "pdf", "retrieve", null);
				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandZujianMeandateData.get("zujianParas"), new ListMapDataSource(mainData));
				var pdfExporter = new JRPdfExporter();
				var pdfOutstream = new ByteArrayOutputStream();
				pdfExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				pdfExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(pdfOutstream));
				pdfExporter.exportReport();

				httpResponse.setContentType("application/pdf");
				// httpResponse.setHeader("Content-disposition", "attachment;filename=" + "12345.pdf");
				httpResponse.setHeader("Content-Disposition", "inline;");
				var outputStream = httpResponse.getOutputStream();
				JasperExportManager.exportReportToPdfStream(jasperPrint, outputStream);
			}else if (list[0].parcel_zone == '国内料件') {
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

				// bos = $.getReportService().getStream("ca_vdr_info_h", 'ca_vdr_info_h', reportData, "pdf", "retrieve", null);
				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandLiaojianMeandateData.get("liaojianParas"), new ListMapDataSource(mainData));
				var pdfExporter = new JRPdfExporter();
				var pdfOutstream = new ByteArrayOutputStream();
				pdfExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				pdfExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(pdfOutstream));
				pdfExporter.exportReport();

				httpResponse.setContentType("application/pdf");
				// httpResponse.setHeader("Content-disposition", "attachment;filename=" + "12345.pdf");
				httpResponse.setHeader("Content-Disposition", "inline;");
				var outputStream = httpResponse.getOutputStream();
				JasperExportManager.exportReportToPdfStream(jasperPrint, outputStream);
			}
		}

		//构造返回数据
		data.put("code","200");
		data.put("msg","success");
		data.put("description","");
		result.put("result",data)
		var response_data = common.toJson(result)
	} catch (e) {
		logmsg("============e==============" +e);
		//构造返回数据
		data.put("code","400");
		data.put("msg","fail");
		data.put("description",e);

		result.put("result", data)
		var response_data = common.toJson(result)
	} finally {

		httpResponse.addHeader('Content-Type', 'application/json')
		httpResponse.writer.print(response_data)
	}
}

common.getInlandZujianMeandate = function(queryService,reportService,rows){
// function getInlandZujianMeandate(queryService,reportService,rows) {
	var inlandZujianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_zujian_map = common.hashMap();
	var attribute12_zujian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].parcel_zone == '国内组件') {
			if (!attribute12_zujian_map[rows[i].attribute12]) {
				attribute12_zujian_map[rows[i].attribute12] = rows[i];
				attribute12_zujian_str = attribute12Str(attribute12_zujian_str,rows[i].attribute12);
			}
		}else {
			throw '请勾选国内组件运输计划';
		}
	}
	logmsg("====attribute12_zujian_map====" + attribute12_zujian_map);
	logmsg("====attribute12_zujian_str====" + attribute12_zujian_str);
	// 2、按提单号分别查询数据
		var zujianLineMap = common.hashMap();
		var zujianShipLineMap = common.hashMap();
		var zujianHeadData = common.arrayList();
		// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
		var zujianHeadDataSql = "SELECT SPT.ATTRIBUTE12,' ' AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_zujian_str +") AND ROWNUM <= 1";
		zujianHeadData = queryService.jdbcTemplate.queryForList(zujianHeadDataSql);
		logmsg("====zujianHeadData====" + zujianHeadData);
		// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
		for (var i = 0; i < zujianHeadData.length; i++) {
			var zujianHeadOtherDataSql = "SELECT SUM(PALLET_NUM) AS PALLET_NUM,SUM(NVL(PALLET_WEIGHT,0)) AS PALLET_WEIGHT,SUM(NVL(PALLET_VOLUME,0)) AS PALLET_VOLUME,SUM(NVL(TOTAL_WEIGHT,0)) AS TOTAL_WEIGHT, SUM(NVL(TOTAL_VOLUME,0)) AS TOTAL_VOLUME FROM (SELECT distinct NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, ROUND(SU.ATTRIBUTE_NUMBER2, 2) AS PALLET_WEIGHT, ROUND(SU.ATTRIBUTE_NUMBER3, 2) AS PALLET_VOLUME, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER2,2) AS TOTAL_WEIGHT, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER3,2) AS TOTAL_VOLUME, SU.UNIT_LENGTH AS PALLET_LENGTH, SU.UNIT_WIDTH AS PALLET_WIDTH, SU.UNIT_HEIGHT AS PALLET_HEIGHT, PI.ATTRIBUTE3 AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ zujianHeadData[i].attribute12 +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT')";
			var zujianHeadOtherData = queryService.jdbcTemplate.queryForList(zujianHeadOtherDataSql);
			if (zujianHeadOtherData.size() > 0) {
				for (var key in zujianHeadOtherData[0]) {
					zujianHeadData[i].put(key,zujianHeadOtherData[0].get(key));
				}
			}
		}
		// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
		for (var key in attribute12_zujian_map) {
			logmsg("====key====" + key);
			// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
			// 230302 gaoyang 增加字段：单车片数/型号/功率
			// var zujianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7)||' '||RG.ATTRIBUTE17   AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TARIFF_ORGANIZATION_NAME AS STALL, SH.ATTRIBUTE14 AS STORE_REMARK, SH.TERM_LOCATION_TEXT AS OTHER_REMARK, NVL((SELECT regexp_replace(listagg(PI.PACKAGED_ITEM_XID, '/') within group(order by PI.PACKAGED_ITEM_XID), '([^/]+)(/\1)*(/|$)', '\1\3') FROM ORDER_RELEASE_LINE ORL LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE PI.PACKAGED_ITEM_XID <> 'DEFAULT' AND ORL.ORDER_RELEASE_GID = ORR.ORDER_RELEASE_GID group by PI.PACKAGED_ITEM_XID),'') AS PACKAGED_ITEM, SH.ATTRIBUTE_NUMBER7 AS POWER FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON  SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SH.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ORR ON ORR.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"'";
			var zujianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7)||' '||RG.ATTRIBUTE17   AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TARIFF_ORGANIZATION_NAME AS STALL, SH.ATTRIBUTE14 AS STORE_REMARK, SH.TERM_LOCATION_TEXT AS OTHER_REMARK,  NVL((SELECT REPLACE(ORL.PACKAGED_ITEM_GID,'TRINA.','') FROM ORDER_RELEASE_LINE ORL WHERE ORL.ORDER_RELEASE_GID = ORR.ORDER_RELEASE_GID AND ORL.PACKAGED_ITEM_GID <> 'DEFAULT' AND ROWNUM <= 1),'') AS PACKAGED_ITEM,  NVL((SELECT ORL.ATTRIBUTE5 FROM ORDER_RELEASE_LINE ORL WHERE ORL.ORDER_RELEASE_GID = ORR.ORDER_RELEASE_GID AND ORL.PACKAGED_ITEM_GID <> 'DEFAULT' AND ROWNUM <= 1), '') AS POWER FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON  SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SH.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ORR ON ORR.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"'";
			var zujianShipLineData = queryService.jdbcTemplate.queryForList(zujianShipLineSql);
			logmsg("====zujianShipLineData====" + zujianShipLineData);
			var total_pallet_num = 0;
			var total_pcs = 0;
			var packaged_item = '';	//用于填充其他无货物的品名
			var power_other = '';	//用于填充其他无货物的功率
			for (var j = 0; j < zujianShipLineData.length; j++) {
				zujianShipLineData[j].put("attribute12",key);
				if (!checkNullOrUndefinde(zujianShipLineData[j].PALLET_NUM)) {
					total_pallet_num = total_pallet_num + zujianShipLineData[j].PALLET_NUM;
				}
				if (!checkNullOrUndefinde(zujianShipLineData[j].TOTAL_PCS)) {
					total_pcs = total_pcs + zujianShipLineData[j].TOTAL_PCS;
				}
				// total_pallet_num = total_pallet_num + (checkNullOrUndefinde(zujianShipLineData[j].PALLET_NUM) ? 0 : zujianShipLineData[j].PALLET_NUM);
				// total_pcs = total_pcs + (checkNullOrUndefinde(zujianShipLineData[j].TOTAL_PCS) ? 0 : zujianShipLineData[j].TOTAL_PCS);
				logmsg("====zujianShipLineData[j].PALLET_NUM====" + zujianShipLineData[j].PALLET_NUM);
				logmsg("====zujianShipLineData[j].TOTAL_PCS====" + zujianShipLineData[j].TOTAL_PCS);
				logmsg("====total_pallet_num1====" + total_pallet_num);
				logmsg("====total_pcs1====" + total_pcs);
				logmsg("====zujianShipLineData[j].PACKAGED_ITEM====" + zujianShipLineData[j].PACKAGED_ITEM);
				zujianShipLineData[j].POWER = _isNullOrEmpty(zujianShipLineData[j].POWER) ? '' : zujianShipLineData[j].POWER.toString()
				zujianShipLineData[j].STALL = _isNullOrEmpty(zujianShipLineData[j].STALL) ? '' : zujianShipLineData[j].STALL.toString()
				zujianShipLineData[j].PACKAGED_ITEM = _isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM) ? '' : zujianShipLineData[j].PACKAGED_ITEM.toString();
				if (!_isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM) ) {
					packaged_item = zujianShipLineData[j].PACKAGED_ITEM.toString();
					power_other = zujianShipLineData[j].POWER.toString();
				}
			}
			// 填充其他无货物的品名
			for (var j = 0; j < zujianShipLineData.length; j++) {
				zujianShipLineData[j].PACKAGED_ITEM = _isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM) ? packaged_item : zujianShipLineData[j].PACKAGED_ITEM.toString();
				zujianShipLineData[j].POWER = _isNullOrEmpty(zujianShipLineData[j].POWER) ? power_other : zujianShipLineData[j].POWER.toString();
				zujianShipLineData[j].MOBILE_NO = _isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? ' ' : zujianShipLineData[j].MOBILE_NO;
			}
			total_pcs = total_pcs.toString();
			var free_pcs = 0;
			total_pallet_num = total_pallet_num.toString();
			var zujianShipLineDataSource = new ListMapDataSource(zujianShipLineData);
			zujianShipLineMap.put(key, zujianShipLineDataSource);
			// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
			var zujianLineSql = "SELECT GOODS_NAME,SUM(PALLET_NUM) AS PALLET_NUM,SUM(PALLET_WEIGHT) AS PALLET_WEIGHT, SUM(PALLET_VOLUME) AS PALLET_VOLUME,SUM(PALLET_LENGTH) AS PALLET_LENGTH, SUM(PALLET_WIDTH) AS PALLET_WIDTH,SUM(PALLET_HEIGHT) AS PALLET_HEIGHT,MAX(PACKING_UNIT) AS PACKING_UNIT FROM (SELECT NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, NVL(ROUND(SU.ATTRIBUTE_NUMBER2, 2),0) AS PALLET_WEIGHT, NVL(ROUND(SU.ATTRIBUTE_NUMBER3, 2),0) AS PALLET_VOLUME, NVL(SU.UNIT_LENGTH,0) AS PALLET_LENGTH, NVL(SU.UNIT_WIDTH,0) AS PALLET_WIDTH, NVL(SU.UNIT_HEIGHT,0) AS PALLET_HEIGHT, NVL(PI.ATTRIBUTE3,'') AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ key +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT') GROUP BY GOODS_NAME";
			logmsg("==========zujianLineSql========" + zujianLineSql);
			var zujianLineData = queryService.jdbcTemplate.queryForList(zujianLineSql);
			logmsg("==========zujianLineData========" + zujianLineData);
			for (var j = 0; j < zujianLineData.length; j++) {
				zujianLineData[j].put("attribute12",key);
				zujianLineData[j].PALLET_NUM = _isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
				zujianLineData[j].TOTAL_PCS = _isNullOrEmpty(total_pcs) ? 0 : total_pcs;
				// 230303 gaoyang 增加免费片数字段，暂无，取0
				zujianLineData[j].FREE_PCS = free_pcs.toString();
			}
			var lineDataSource = new ListMapDataSource(zujianLineData);
			zujianLineMap.put(key, lineDataSource);
			// 2.3.3、头更新总片数/总托数
			for (var j = 0; j < zujianHeadData.length; j++) {
				if (zujianHeadData[j].attribute12 == key) {
					zujianHeadData[j].PALLET_NUM = _isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
					zujianHeadData[j].TOTAL_PCS = _isNullOrEmpty(total_pcs) ? 0 : total_pcs;
				}
			}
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

common.getInlandLiaojianMeandate = function(queryService,reportService,rows){
// function getInlandLiaojianMeandate(queryService,reportService,rows) {
	var inlandLiaojianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_liaojian_map = common.hashMap();
	var attribute12_liaojian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].parcel_zone == '国内料件') {
			if (!attribute12_liaojian_map[rows[i].attribute12]) {
				attribute12_liaojian_map[rows[i].attribute12] = rows[i];
				attribute12_liaojian_str = attribute12Str(attribute12_liaojian_str,rows[i].attribute12);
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
	var liaojianHeadDataSql = "SELECT SPT.ATTRIBUTE12,NVL(SPT.ATTRIBUTE14,' ') AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_liaojian_str +") AND ROWNUM <= 1";
	liaojianHeadData = queryService.jdbcTemplate.queryForList(liaojianHeadDataSql);
	logmsg("====liaojianHeadData====" + liaojianHeadData);
	// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
	for (var i = 0; i < liaojianHeadData.length; i++) {
		var lioajianHeadOtherDataSql = "SELECT SUM(PALLET_NUM) AS PALLET_NUM,SUM(NVL(PALLET_WEIGHT,0)) AS PALLET_WEIGHT,SUM(NVL(PALLET_VOLUME,0)) AS PALLET_VOLUME,SUM(NVL(TOTAL_WEIGHT,0)) AS TOTAL_WEIGHT, SUM(NVL(TOTAL_VOLUME,0)) AS TOTAL_VOLUME FROM (SELECT distinct NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, ROUND(SU.ATTRIBUTE_NUMBER2, 2) AS PALLET_WEIGHT, ROUND(SU.ATTRIBUTE_NUMBER3, 2) AS PALLET_VOLUME, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER2,2) AS TOTAL_WEIGHT, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER3,2) AS TOTAL_VOLUME, SU.UNIT_LENGTH AS PALLET_LENGTH, SU.UNIT_WIDTH AS PALLET_WIDTH, SU.UNIT_HEIGHT AS PALLET_HEIGHT, PI.ATTRIBUTE3 AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ liaojianHeadData[i].attribute12 +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT')";
		var liaojianHeadOtherData = queryService.jdbcTemplate.queryForList(lioajianHeadOtherDataSql);
		if (liaojianHeadOtherData.size() > 0) {
			for (var key in liaojianHeadOtherData[0]) {
				liaojianHeadData[i].put(key,liaojianHeadOtherData[0].get(key));
			}
		}
	}
	// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
	for (var key in attribute12_liaojian_map) {
		logmsg("====key====" + key);
		// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
		var liaojianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7)||' '||RG.ATTRIBUTE17 AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TARIFF_ORGANIZATION_NAME AS STALL, SH.ATTRIBUTE14 AS STORE_REMARK, SH.TERM_LOCATION_TEXT AS OTHER_REMARK, SOU.LOCATION_XID AS SOURCE_LOCATION, DES.LOCATION_XID AS DESTINATION_LOCATION FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON  SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN LOCATION SOU ON SOU.LOCATION_GID = SH.SOURCE_LOCATION_GID LEFT JOIN LOCATION DES ON DES.LOCATION_GID = SH.DEST_LOCATION_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"'";
		var liaojianShipLineData = queryService.jdbcTemplate.queryForList(liaojianShipLineSql);
		var total_pallet_num = 0;
		var total_pcs = 0;
		for (var j = 0; j < liaojianShipLineData.length; j++) {
			liaojianShipLineData[j].put("attribute12",key);
			if (!checkNullOrUndefinde(liaojianShipLineData[j].PALLET_NUM)) {
				total_pallet_num = total_pallet_num + liaojianShipLineData[j].PALLET_NUM;
			}
			if (!checkNullOrUndefinde(liaojianShipLineData[j].TOTAL_PCS)) {
				total_pcs = total_pcs + liaojianShipLineData[j].TOTAL_PCS;
			}
			// total_pallet_num = total_pallet_num + (checkNullOrUndefinde(liaojianShipLineData[j].PALLET_NUM) ? 0 : liaojianShipLineData[j].PALLET_NUM);
			// total_pcs = total_pcs + (checkNullOrUndefinde(liaojianShipLineData[j].TOTAL_PCS) ? 0 : liaojianShipLineData[j].TOTAL_PCS);
			logmsg("====liaojianShipLineData[j].PALLET_NUM====" + liaojianShipLineData[j].PALLET_NUM);
			logmsg("====liaojianShipLineData[j].TOTAL_PCS====" + liaojianShipLineData[j].TOTAL_PCS);
			logmsg("====total_pallet_num1====" + total_pallet_num);
			logmsg("====total_pcs1====" + total_pcs);
		}
		total_pcs = total_pcs.toString();
		total_pallet_num = total_pallet_num.toString();
		var liaojianShipLineDataSource = new ListMapDataSource(liaojianShipLineData);
		liaojianShipLineMap.put(key, liaojianShipLineDataSource);
		// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
		var liaojianLineSql = "SELECT GOODS_NAME,SUM(PALLET_NUM) AS PALLET_NUM,SUM(PALLET_WEIGHT) AS PALLET_WEIGHT, SUM(PALLET_VOLUME) AS PALLET_VOLUME,SUM(PALLET_LENGTH) AS PALLET_LENGTH, SUM(PALLET_WIDTH) AS PALLET_WIDTH,SUM(PALLET_HEIGHT) AS PALLET_HEIGHT,MAX(PACKING_UNIT) AS PACKING_UNIT FROM (SELECT NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, NVL(ROUND(SU.ATTRIBUTE_NUMBER2, 2),0) AS PALLET_WEIGHT, NVL(ROUND(SU.ATTRIBUTE_NUMBER3, 2),0) AS PALLET_VOLUME, NVL(SU.UNIT_LENGTH,0) AS PALLET_LENGTH, NVL(SU.UNIT_WIDTH,0) AS PALLET_WIDTH, NVL(SU.UNIT_HEIGHT,0) AS PALLET_HEIGHT, NVL(PI.ATTRIBUTE3,'') AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ key +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT') GROUP BY GOODS_NAME";
		var liaojianLineData = queryService.jdbcTemplate.queryForList(liaojianLineSql);
		for (var j = 0; j < liaojianLineData.length; j++) {
			liaojianLineData[j].put("attribute12",key);
			liaojianLineData[j].PALLET_NUM = _isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
			liaojianLineData[j].TOTAL_PCS = _isNullOrEmpty(total_pcs) ? 0 : total_pcs;
		}
		var lineDataSource = new ListMapDataSource(liaojianLineData);
		liaojianLineMap.put(key, lineDataSource);
		// 2.3.3、头更新总片数/总托数
		for (var j = 0; j < liaojianHeadData.length; j++) {
			if (liaojianHeadData[j].attribute12 == key) {
				liaojianHeadData[j].PALLET_NUM = _isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
				liaojianHeadData[j].TOTAL_PCS = _isNullOrEmpty(total_pcs) ? 0 : total_pcs;
			}
		}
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

function attribute12Str(str1,str2) {
	if (str1 == '') {
		str1 = "'" + str2 + "'";
	}else {
		str1 = str1 + ",'" + str2 + "'";
	}
	return str1;
}

function checkNullOrUndefinde(str) {
	if (str == '0' || str == null || str == undefined || str == '') {
		return true;
	}else {
		return false;
	}
}

// 下载委托书-excel
httpHandlers.downInlandMeandate4Otm = function($, httpRequest, httpResponse) {
  logmsg("========downInlandMeandate4Otm====开始====")
  var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
  logmsg("========shipment_gid=======" + shipment_gid);
	var result = common.hashMap();
	var data = common.hashMap();

	try {
		var sql = "select attribute12,parcel_zone,order_base_gid from shipment where shipment_gid = '"+ shipment_gid +"'";
	  var list = $.queryService.jdbcTemplate.queryForList(sql);
		logmsg("========sql=======" + sql);
		logmsg("========list=======" + list);
	  if (list.size() <= 0) {
	    throw '运单号有误，请刷新后重试'
	  }else {
			if (_isNullOrEmpty(list[0].attribute12)) {
				throw '勾选的运单['+ shipment_gid +']提单号为空'
			}
	    var queryService = $.getQueryService();
	    var reportService =$.getReportService();

			//校验数据来源：发货通知？订单导入？
			var check_scp = true;
			if (_isNullOrEmpty(list[0].order_base_gid)) {
				check_scp = false;	//无基础订单外键，来源是订单导入，按原来模式查询
			}
			logmsg("========check_scp=======" + check_scp);
	    if (list[0].parcel_zone == '国内组件') {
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

	      //导出
	      var fileName = "委托书_" + list[0].attribute12 + ".xls";
	      httpResponse.setContentType("application/vnd.ms-excel;charset=utf8");
	      httpResponse.setHeader("Content-disposition", "attachment;filename=" + URLEncoder.encode(fileName,"utf8"));

	      var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
	      Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(excelOutstream.toByteArray()), httpResponse.getOutputStream());
			}else if (list[0].parcel_zone == '国内料件') {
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


	      var fileName = "委托书_" + list[0].attribute12 + ".xls";
	      httpResponse.setContentType("application/vnd.ms-excel;charset=utf8");
	      httpResponse.setHeader("Content-disposition", "attachment;filename=" + URLEncoder.encode(fileName,"utf8"));

	      var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
	      Java.type("logwire.core.support.StreamUtil").copyStream(new ByteArrayInputStream(excelOutstream.toByteArray()), httpResponse.getOutputStream());

			}
	  }
		//构造返回数据
		data.put("code","200");
		data.put("msg","下载成功");
		data.put("description","");
		result.put("result",data)
		var response_data = common.toJson(result)
	} catch (e) {
		logmsg("============e==============" +e);
		//构造返回数据
		data.put("code","400");
		data.put("msg","下载失败");
		data.put("description",e);

		result.put("result", data)
		var response_data = common.toJson(result)
	} finally {

		httpResponse.addHeader('Content-Type', 'application/json')
		httpResponse.writer.print(response_data)
	}
	logmsg("==========downInlandMeandate4Otm====结束====")
}

// 发送委托书
httpHandlers.sendInlandMeandate4Otm = function($, httpRequest, httpResponse) {
  logmsg("========sendInlandMeandate4Otm=======")
  var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
  logmsg("========shipment_gid=======" + shipment_gid);
	var otmHost = $.preferenceService.getString("OtmHost", null, null);
	var result = common.hashMap();
	var data = common.hashMap();

	try {
		var sql = "select shipment_xid,attribute12,parcel_zone,attribute1,order_base_gid,servprov_gid,attribute6 from shipment where shipment_gid = '"+ shipment_gid +"'";
		var list = $.queryService.jdbcTemplate.queryForList(sql);
		if (list.size() <= 0) {
			throw '运单号有误，请刷新后重试'
		}else {
			if (_isNullOrEmpty(list[0].attribute12)) {
				throw '勾选的运单['+ shipment_gid +']提单号为空'
			}
			// 230303 gaoyang 增加委托书发送记录校验
			var check_list = $.queryService.select("meandate_send_log").eq("attribute12",list[0].attribute12).eq("is_active",'1').findAll();
			// .eq("shipment_gid",shipment_gid).eq("bl_no",list[0].attribute1)
			if (check_list.size() > 0) {
				// 230511 gaoyang 增加校验是否全部运单都发送，不是全部，则发送，是全部则报错
				var check_bs_senddate_sql = "select count(1) as countt from shipment where attribute12 = '"+ list[0].attribute12 +"' and send_email_date is null";
				logmsg("========check_bs_senddate_sql========" + check_bs_senddate_sql);
				var check_bs_senddate = $.queryService.jdbcTemplate.queryForList(check_bs_senddate_sql);
				logmsg("========check_bs_senddate========" + check_bs_senddate);
				if (_isNullOrEmpty(check_bs_senddate[0].countt) || check_bs_senddate[0].countt <= 0) {
					throw '提单['+ list[0].attribute12 +']已于['+ check_list[0].send_email_date +']发送委托书，不能重复发送'
				}
			}

			var queryService = $.getQueryService();
			var reportService =$.getReportService();

			var emailList = common.arrayList();
			var serv_emailList = common.arrayList();
			var emails = '';
			//查询供应商邮箱
			if (_isNullOrEmpty(list[0].servprov_gid)) {
				throw '运输计划['+ list[0].shipment_xid +']承运商不能为空'
			}else {
				var servprov = $.queryService.select("location").eq("location_gid",list[0].servprov_gid).findAll();
				if (servprov.length <= 0) {
					throw '根据承运商['+ list[0].servprov_gid +']查询不到运输点数据'
				}else {
					emails = servprov[0].attribute4;
					if (_isNullOrEmpty(emails)) {
						throw '承运商['+ list[0].servprov_gid +']未维护邮箱数据'
					}else {
						serv_emailList = emails.toString().split(',')
						logmsg("========serv_emailList========" + serv_emailList)
						logmsg("========serv_emailList.length========" + serv_emailList.length)
						if (serv_emailList.length <= 0) {
							throw '承运商['+ list[0].servprov_gid +']未维护邮箱数据'+serv_emailList
						}
					}
				}
			}
			//校验数据来源：发货通知？订单导入？
			var check_scp = true;
			if (_isNullOrEmpty(list[0].order_base_gid)) {
				check_scp = false;	//无基础订单外键，来源是订单导入，按原来模式查询
			}
			if (list[0].parcel_zone == '国内组件') {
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

				// bos = $.getReportService().getStream("ca_vdr_info_h", 'ca_vdr_info_h', reportData, "pdf", "retrieve", null);
				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandZujianMeandateData.get("zujianParas"), new ListMapDataSource(mainData));
				// var pdfExporter = new JRPdfExporter();
				// var pdfOutstream = new ByteArrayOutputStream();
				// pdfExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				// pdfExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(pdfOutstream));
				// pdfExporter.exportReport();

				var excelExporter = new JRXlsExporter();
				var excelOutstream = new ByteArrayOutputStream();
				excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
				excelExporter.exportReport();

				// var title="委托书提醒邮件";
				// var title = list[0].attribute12 + ' ' + list[0].attribute6 + '托运信息';
				var title = (_isNullOrEmpty(list[0].attribute6)? '' : (list[0].attribute6 + '+')) + list[0].attribute12 + ' ' + '托运信息';
				var content = "您好！您有以下委托书，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t";
				serv_emailList.forEach(function (item) {
					// 检查承运商邮箱是否存在特殊字符
					logmsg("===========item===========" + item);
					logmsg("==========123===========" + common.checkSpecialStr(item.toString()));
					if (common.checkSpecialStr(item.toString())) {
						throw '承运商['+ list[0].servprov_gid +']维护的邮箱数据['+emails+']存在特殊字符，请重新维护'
					}
					emailList.add(item);
				});
				if (otmHost.indexOf('otm.trinasolar')<0) {
					logmsg("======组件=====" + otmHost);
					// title="委托书提醒邮件";
					// title = '【测试】' + list[0].attribute12 + ' ' + list[0].attribute6 + '托运信息';
					title = '【测试】' + (_isNullOrEmpty(list[0].attribute6)? '' : (list[0].attribute6 + '+')) + list[0].attribute12 + ' ' + '托运信息';
					// emailList = testMail4Zujian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length)

				// var excelFileName = "委托书_" + list[0].attribute12 + ".xls";
				var excelFileName = (_isNullOrEmpty(list[0].attribute6)? '' : (list[0].attribute6 + '+')) + list[0].attribute12 + ' ' + '托运信息.xls';
				// var pdfFileName = "委托书_" + list[0].attribute12 + ".pdf";
				// common.sendMeandateEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, pdfFileName, excelOutstream, pdfOutstream);
				common.sendMeandateEmailWithExcel($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, excelOutstream);

			}else if (list[0].parcel_zone == '国内料件') {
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

				// bos = $.getReportService().getStream("ca_vdr_info_h", 'ca_vdr_info_h', reportData, "pdf", "retrieve", null);
				var jasperPrint = JasperFillManager.fillReport(jasperReport, inlandLiaojianMeandateData.get("liaojianParas"), new ListMapDataSource(mainData));
				// var pdfExporter = new JRPdfExporter();
				// var pdfOutstream = new ByteArrayOutputStream();
				// pdfExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				// pdfExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(pdfOutstream));
				// pdfExporter.exportReport();

				var excelExporter = new JRXlsExporter();
				var excelOutstream = new ByteArrayOutputStream();
				excelExporter.setExporterInput(new SimpleExporterInput(jasperPrint));
				excelExporter.setExporterOutput(new SimpleOutputStreamExporterOutput(excelOutstream));
				excelExporter.exportReport();

				// var title="委托书提醒邮件";
				// var title = list[0].attribute12 + ' ' + list[0].attribute6 + '托运信息';
				var title = (_isNullOrEmpty(list[0].attribute6)? '' : (list[0].attribute6 + '+')) + list[0].attribute12 + ' ' + '托运信息';
				var content = "您好！您有以下委托书，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
				serv_emailList.forEach(function (item) {
					// 检查承运商邮箱是否存在特殊字符
					logmsg("===========item===========" + item);
					logmsg("==========123===========" + common.checkSpecialStr(item.toString()));
					if (common.checkSpecialStr(item.toString())) {
						throw '承运商['+ list[0].servprov_gid +']维护的邮箱数据['+emails+']存在特殊字符，请重新维护'
					}
					emailList.add(item);
				});
				if (otmHost.indexOf('otm.trinasolar')<0) {
					logmsg("======料件=====" + otmHost);
					// title="委托书提醒邮件(测试)";
					// title = '【测试】' + list[0].attribute12 + ' ' + list[0].attribute6 + '托运信息';
					title = '【测试】' + (_isNullOrEmpty(list[0].attribute6)? '' : (list[0].attribute6 + '+')) + list[0].attribute12 + ' ' + '托运信息';
					// emailList = testMail4Liaojian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length)
				// emailList.addAll(serv_emailList)

				// var excelFileName = "委托书_" + list[0].attribute12 + ".xls";
				var excelFileName = (_isNullOrEmpty(list[0].attribute6)? '' : (list[0].attribute6 + '+')) + list[0].attribute12 + ' ' + '托运信息.xls';
				// var pdfFileName = "委托书_" + list[0].attribute12 + ".pdf";
				// common.sendMeandateEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, pdfFileName, excelOutstream, pdfOutstream);
				common.sendMeandateEmailWithExcel($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, null, excelFileName, excelOutstream);

			}

			// 23-01-16 gaoyang 增加委托书发送记录
			$.queryService.createUpdate("shipment").eq("attribute12",list[0].attribute12).set("send_email_date",common.now()).set("log_email","Y").update();
			//更新邮箱参考号
			var insert_refnum_sql = "insert into shipment_refnum(shipment_gid,shipment_refnum_qual_gid,shipment_refnum_value,domain_name,insert_user,insert_date)";
			insert_refnum_sql = insert_refnum_sql + " select ship.shipment_gid,'TRINA.BOOKING_EMAIL_SENT','"+ emails +"','TRINA','"+ $.userName +"',sysdate-1/3 from shipment ship where ship.attribute12 = '"+ list[0].attribute12 +"' and not exists(select 1 from shipment_refnum where shipment_gid = ship.shipment_gid and shipment_refnum_qual_gid = 'TRINA.BOOKING_EMAIL_SENT')"
			logmsg("insert_refnum_sql===========" + insert_refnum_sql);
			$.queryService.jdbcTemplate.update(insert_refnum_sql);
			var update_sql = "update shipment_refnum set shipment_refnum_value = '"+ emails +"' where shipment_refnum_qual_gid = 'TRINA.BOOKING_EMAIL_SENT' and shipment_gid in (select shipment_gid from shipment where attribute12 = '"+ list[0].attribute12 +"')";
			logmsg("update_sql===========" + update_sql);
			$.queryService.jdbcTemplate.update(update_sql);
			var insert_map = common.hashMap();
			insert_map.put("shipment_gid",shipment_gid);
			insert_map.put("shipment_xid",list[0].shipment_xid);
			insert_map.put("bl_no",list[0].attribute1);
			insert_map.put("attribute12",list[0].attribute12);
			insert_map.put("send_email_date",common.now());
			insert_map.put("is_active","1");
			$.queryService.insert("meandate_send_log",insert_map);
			// 23-03-03 gaoyang 增加发送委托书邮箱明细记录
			for (var i = 0; i < emailList.length; i++) {
				var insert_line_map = common.hashMap();
				insert_line_map.put("head_id",insert_map.id);
				insert_line_map.put("shipment_gid",shipment_gid);
				insert_line_map.put("shipment_xid",list[0].shipment_xid);
				insert_line_map.put("bl_no",list[0].attribute1);
				insert_line_map.put("attribute12",list[0].attribute12);
				insert_line_map.put("send_email_date",common.now());
				insert_line_map.put("email_address",emailList[i]);
				$.queryService.insert("meandate_send_log_detail",insert_line_map);
			}
		}
		//构造返回数据
		data.put("code","200");
		data.put("msg","委托书发送成功");
		data.put("description","");
		result.put("result",data)
		var response_data = common.toJson(result)
	} catch (e) {
		logmsg("============e==============" +e);
		//构造返回数据
		data.put("code","400");
		data.put("msg","委托书发送失败");
		data.put("description",e);

		result.put("result", data)
		var response_data = common.toJson(result)
	} finally {
		httpResponse.addHeader('Content-Type', 'application/json')
		httpResponse.writer.print(response_data)
	}
	logmsg("==========sendInlandMeandate4Otm====结束====")
}

function testMail4Zujian(){
	var emailList = common.arrayList();
	emailList.add("ian.gao@greaconsulting.com");//gaoyang
	// emailList.add("shuting.xu@trinasolar.com");//徐淑婷
	// emailList.add("yaqin.xu01@trinasolar.com");//徐亚芹
	emailList.add("tianming.li@trinasolar.com");//litianming
	emailList.add("lwl719603766@163.com");//lwl163
	emailList.add("gaoyang2222@vip.qq.com");//gaoyang2
	emailList.add("40163062@qq.com");//litianming2
	return emailList;
}
function testMail4Liaojian(){
	var emailList = common.arrayList();
	emailList.add("ian.gao@greaconsulting.com");//gaoyang
	// emailList.add("shuting.xu@trinasolar.com");//徐淑婷
	// emailList.add("yaqin.xu01@trinasolar.com");//徐亚芹
	emailList.add("tianming.li@trinasolar.com");//litianming
	emailList.add("lwl719603766@163.com");//lwl163
	emailList.add("gaoyang2222@vip.qq.com");//gaoyang2
	emailList.add("40163062@qq.com");//litianming2
	return emailList;
}

// 删除委托书发送记录
httpHandlers.deleteMeandateSendLog = function($, httpRequest, httpResponse) {
	logmsg("========deleteMeandateSendLog====开始====")
	var shipment_gid = httpRequest.getParameter('SHIPMENT_GID');
	var otmHost = $.preferenceService.getString("OtmHost", null, null);
	logmsg("========shipment_gid=======" + shipment_gid);
	var result = common.hashMap();
	var data = common.hashMap();

	try {
		var sql = "select attribute12,parcel_zone,order_base_gid,servprov_gid,shipment_xid from shipment where shipment_gid = '"+ shipment_gid +"'";
		var list = $.queryService.jdbcTemplate.queryForList(sql);
		if (list.size() <= 0) {
			throw '运单号有误，请刷新后重试'
		}else {
			if (_isNullOrEmpty(list[0].attribute12)) {
				throw '勾选的运单['+ shipment_gid +']提单号为空'
			}
			// 1、查询是否有委托书记录-非物理删除，is_active字段标记
			var meandate_send_log_list = $.queryService.select("meandate_send_log").eq("attribute12",list[0].attribute12).eq("is_active","1").findAll();
			if (meandate_send_log_list.size() <= 0) {
				throw '未查询到提单['+ list[0].attribute12 +']的委托书发送记录'
			}else {
				// 2、将is_active更新为0
				// $.queryService.createUpdate("meandate_send_log").eq("attribute12",list[0].attribute12).eq("is_active","1").set("is_active","0").update();
				// 3、将运单的委托书发送时间更新为空
				$.queryService.createUpdate("shipment").eq("shipment_gid",shipment_gid).set("send_email_date",null).set("log_email","N").update();
				// 4、更新该运单的参考号
				var update_ref_sql = "update shipment_refnum set shipment_refnum_value='N' where shipment_gid = '"+ shipment_gid +"' and shipment_refnum_qual_gid='TRINA.BOOKING_EMAIL_SENT'";
				logmsg("update_ref_sql===========" + update_ref_sql);
				$.queryService.jdbcTemplate.update(update_ref_sql);

				// 5、发送提醒邮件
				var emailList = common.arrayList();
				var serv_emailList = common.arrayList();
				var servprov = $.queryService.select("location").eq("location_gid",list[0].servprov_gid).findAll();
				if (servprov.length <= 0) {
					throw '根据承运商['+ list[0].servprov_gid +']查询不到运输点数据'
				}else {
					emails = servprov[0].attribute4;
					if (_isNullOrEmpty(emails)) {
						throw '承运商['+ list[0].servprov_gid +']未维护邮箱数据'
					}else {
						serv_emailList = emails.toString().split(',')
						logmsg("========serv_emailList========" + serv_emailList)
						logmsg("========serv_emailList.length========" + serv_emailList.length)
						if (serv_emailList.length <= 0) {
							throw '承运商['+ list[0].servprov_gid +']未维护邮箱数据'+serv_emailList
						}
					}
				}

				var title = "运单号为'"+ list[0].shipment_xid +"'、订舱号为：'"+ list[0].attribute12 +"'的运输任务装车计划已取消，请勿安排车辆";
				var content = "运单号为'"+ list[0].shipment_xid +"'、订舱号为：'"+ list[0].attribute12 +"'的运输任务装车计划已取消，请勿安排车辆";
				serv_emailList.forEach(function (item) {
					emailList.add(item);
				});
				if (otmHost.indexOf('otm.trinasolar')<0) {
					logmsg("======组件=====" + otmHost);
					var title = "【测试】运单号为'"+ list[0].shipment_xid +"'、订舱号为：'"+ list[0].attribute12 +"'的运输任务装车计划已取消，请勿安排车辆";
					emailList = testMail4Zujian();//接收邮箱列表
				}
				logmsg("===========emailList===========" + emailList);
			  logmsg("===========emailList.length=========" + emailList.length);

				common.sendEmailWithOutFile($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content);
			}
		}
		//构造返回数据
		data.put("code","200");
		data.put("msg","委托书发送记录删除成功");
		data.put("description","");
		result.put("result",data)
		var response_data = common.toJson(result)
	} catch (e) {
		logmsg("============e==============" +e);
		//构造返回数据
		data.put("code","400");
		data.put("msg","委托书发送记录删除失败");
		data.put("description",e);

		result.put("result", data)
		var response_data = common.toJson(result)
	} finally {

		httpResponse.addHeader('Content-Type', 'application/json')
		httpResponse.writer.print(response_data)
	}
	logmsg("==========deleteMeandateSendLog====结束====")
}

common.getInlandZujianMeandateScp = function(queryService,reportService,rows){
// function getInlandZujianMeandate(queryService,reportService,rows) {
	var inlandZujianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_zujian_map = common.hashMap();
	var attribute12_zujian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].parcel_zone == '国内组件') {
			if (!attribute12_zujian_map[rows[i].attribute12]) {
				attribute12_zujian_map[rows[i].attribute12] = rows[i];
				attribute12_zujian_str = attribute12Str(attribute12_zujian_str,rows[i].attribute12);
			}
		}else {
			throw '请勾选国内组件运输计划';
		}
	}
	logmsg("====attribute12_zujian_map====" + attribute12_zujian_map);
	logmsg("====attribute12_zujian_str====" + attribute12_zujian_str);
	// 2、按提单号分别查询数据
		var zujianLineMap = common.hashMap();
		var zujianShipLineMap = common.hashMap();
		var zujianHeadData = common.arrayList();
		// 2.1、查询主报表数据--提单号/运单号/承运商名称/提货地址/提货时间/提货联系人/送货地址/送货联系人
		var zujianHeadDataSql = "SELECT SPT.ATTRIBUTE12,' ' AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_zujian_str +") AND ROWNUM <= 1";
		zujianHeadData = queryService.jdbcTemplate.queryForList(zujianHeadDataSql);
		logmsg("====zujianHeadData==1==" + zujianHeadData);
		// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
		// 2023-04-14 scp来的数据，去运单上的数据
		for (var i = 0; i < zujianHeadData.length; i++) {
			var zujianHeadOtherDataSql = "SELECT SUM(SHIP.TOTAL_SHIP_UNIT_COUNT) AS PALLET_NUM,SUM(SHIP.TOTAL_ITEM_PACKAGE_COUNT) AS TOTAL_PCS,SUM(SHIP.TOTAL_WEIGHT) AS TOTAL_WEIGHT,SUM(SHIP.TOTAL_VOLUME) AS TOTAL_VOLUME FROM SHIPMENT SHIP WHERE SHIP.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SHIP.ATTRIBUTE12 = '"+ zujianHeadData[i].attribute12 +"'"
			var zujianHeadOtherData = queryService.jdbcTemplate.queryForList(zujianHeadOtherDataSql);
			if (zujianHeadOtherData.size() > 0) {
				zujianHeadOtherData[0].PALLET_NUM = _isNullOrEmpty(zujianHeadOtherData[0].PALLET_NUM) ? '0' : zujianHeadOtherData[0].PALLET_NUM.toString();
				zujianHeadOtherData[0].TOTAL_PCS = _isNullOrEmpty(zujianHeadOtherData[0].TOTAL_PCS) ? '0' : zujianHeadOtherData[0].TOTAL_PCS.toString();
				for (var key in zujianHeadOtherData[0]) {
					zujianHeadData[i].put(key,zujianHeadOtherData[0].get(key));
				}
			}
			var sour_sql = "select loc1.description,loc1.attribute2,loc1.attribute3 from tri_shipment_line shipl left join location loc1 on loc1.location_gid = shipl.source_location_gid where shipl.shipment_gid in (select shipment_gid from shipment where attribute12 = '"+ zujianHeadData[i].attribute12 +"') and shipl.packaged_item_xid <> 'DEFAULT' group by loc1.description,loc1.attribute2,loc1.attribute3";
			var sour_list = queryService.jdbcTemplate.queryForList(sour_sql);
			var dest_sql = "select loc2.description,loc2.attribute2,loc2.attribute3 from tri_shipment_line shipl left join location loc2 on loc2.location_gid = shipl.dest_location_gid where shipl.shipment_gid in (select shipment_gid from shipment where attribute12 = '"+ zujianHeadData[i].attribute12 +"') and shipl.packaged_item_xid <> 'DEFAULT' group by loc2.description,loc2.attribute2,loc2.attribute3";
			var dest_list = queryService.jdbcTemplate.queryForList(dest_sql);
			if (sour_list.length > 0) {
				var pickup_addr = '';
				var pickup_contact = '';
				for (var j = 0; j < sour_list.length; j++) {
					var sour_description = _isNullOrEmpty(sour_list[j].description) ? '' : sour_list[j].description;
					var sour_linkman = _isNullOrEmpty(sour_list[j].attribute2) ? '' : sour_list[j].attribute2;
					var sour_tel = _isNullOrEmpty(sour_list[j].attribute3) ? '' : sour_list[j].attribute3;
					var sour_contact = '';
					if (sour_linkman != '' && sour_tel == '') {
						sour_contact = sour_linkman;
					}else if (sour_linkman == '' && sour_tel != '') {
						sour_contact = sour_tel;
					}else if (sour_linkman != '' && sour_tel != '') {
						sour_contact = sour_linkman + '-' +sour_tel;
					}
					if (pickup_addr == '') {
						pickup_addr = sour_description;
					}else {
						if (sour_description != '') {
							pickup_addr = pickup_addr + '\t\n' + sour_description;
						}
					}
					if (sour_contact != '') {
						if (pickup_contact == '') {
							pickup_contact = sour_contact
						}else {
							pickup_contact = pickup_contact + '\t\n' + sour_contact
						}
					}
				}
				if (delivery_addr != '') {
					zujianHeadData[i].PICKUP_ADDR = pickup_addr;
				}
				if (delivery_contact != '') {
					zujianHeadData[i].PICKUP_CONTACT = pickup_contact;
				}
			}
			if (dest_list.length > 0) {
				var delivery_addr = '';
				var delivery_contact = '';
				for (var j = 0; j < dest_list.length; j++) {
					var dest_description = _isNullOrEmpty(dest_list[j].description) ? '' : dest_list[j].description;
					var dest_linkman = _isNullOrEmpty(dest_list[j].attribute2) ? '' : dest_list[j].attribute2;
					var dest_tel = _isNullOrEmpty(dest_list[j].attribute3) ? '' : dest_list[j].attribute3;
					var dest_contact = '';
					if (dest_linkman != '' && dest_tel == '') {
						dest_contact = dest_linkman;
					}else if (dest_linkman == '' && dest_tel != '') {
						dest_contact = dest_tel;
					}else if (dest_linkman != '' && dest_tel != '') {
						dest_contact = dest_linkman + '-' +dest_tel;
					}
					if (delivery_addr == '') {
						delivery_addr = dest_description;
					}else {
						if (dest_description != '') {
							delivery_addr = delivery_addr + '\t\n' + dest_description;
						}
					}
					if (dest_contact != '') {
						if (delivery_contact == '') {
							delivery_contact = dest_contact
						}else {
							delivery_contact = delivery_contact + '\t\n' + dest_contact
						}
					}
				}
				if (delivery_addr != '') {
					zujianHeadData[i].DELIVERY_ADDR = delivery_addr;
				}
				if (delivery_contact != '') {
					zujianHeadData[i].DELIVERY_CONTACT = delivery_contact;
				}
			}
		}
		logmsg("====zujianHeadData==2==" + zujianHeadData);
		// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
		for (var key in attribute12_zujian_map) {
			logmsg("====key====" + key);
			// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
			// 230302 gaoyang 增加字段：单车片数/型号/功率
			// NVL((REGEXP_REPLACE((LISTAGG(REPLACE(SHL.SOURCE_LOCATION_GID,'TRINA.','')||'_'||SHL.PALLETS, '/') WITHIN GROUP(ORDER BY REPLACE(SHL.SOURCE_LOCATION_GID,'TRINA.','')||'_'||SHL.PALLETS)), '([^/]+)(/\1)*(/|$)', '\1\3')), '') AS STORE_REMARK,
			// NVL((LISTAGG(REPLACE(SHL.SOURCE_LOCATION_GID,'TRINA.','')||'_'||SHL.PALLETS, '/') WITHIN GROUP(ORDER BY REPLACE(SHL.SOURCE_LOCATION_GID,'TRINA.','')||'_'||SHL.PALLETS)), '') AS STORE_REMARK,
			// NVL((REGEXP_REPLACE((LISTAGG(PI.PACKAGED_ITEM_XID, '/') WITHIN GROUP(ORDER BY PI.PACKAGED_ITEM_XID)), '([^/]+)(/\1)*(/|$)', '\1\3')), '') AS PACKAGED_ITEM
			// NVL((REGEXP_REPLACE((LISTAGG(SHL.POWER, '/') WITHIN GROUP(ORDER BY SHL.POWER)), '([^/]+)(/\1)*(/|$)', '\1\3')), '') AS POWER
			var zujianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7) || ' ' || RG.ATTRIBUTE17 AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM,  NVL((LISTAGG(SHL.CURRENT_GRADING, '/') WITHIN GROUP(ORDER BY SHL.CURRENT_GRADING)), '') AS STALL, SH.TERM_LOCATION_TEXT AS OTHER_REMARK, NVL((LISTAGG(PI.PACKAGED_ITEM_XID, '/') WITHIN GROUP(ORDER BY PI.PACKAGED_ITEM_XID)), '') AS PACKAGED_ITEM, NVL((LISTAGG(SHL.POWER, '/') WITHIN GROUP(ORDER BY SHL.POWER)), '') AS POWER FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN TRI_SHIPMENT_LINE SHL ON SHL.SHIPMENT_GID = SH.SHIPMENT_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = SHL.PACKAGED_ITEM_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"' AND PI.PACKAGED_ITEM_XID <> 'DEFAULT' AND SHL.SCP_DELETED <> 'Y' GROUP BY SH.SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7), SH.ATTRIBUTE11, SH.ATTRIBUTE9, SH.ATTRIBUTE10, SH.ATTRIBUTE6, SH.TOTAL_ITEM_PACKAGE_COUNT, SH.TOTAL_SHIP_UNIT_COUNT, SH.TERM_LOCATION_TEXT, RG.ATTRIBUTE17"
			logmsg("====zujianShipLineSql==1==" + zujianShipLineSql);
			var zujianShipLineData = queryService.jdbcTemplate.queryForList(zujianShipLineSql);
			logmsg("====zujianShipLineData==1==" + zujianShipLineData);
			for (var j = 0; j < zujianShipLineData.length; j++) {
				// 去重
				var shipment_xid = zujianShipLineData[j].SHIPMENT_XID;
				var distinct_store_sql = "select (REPLACE(SOURCE_LOCATION_GID,'TRINA.','')||'_'||sum(pallets)) as store from tri_shipment_line where shipment_gid = 'TRINA."+ shipment_xid +"' AND PACKAGED_ITEM_GID <> 'DEFAULT' AND SCP_DELETED<>'Y' group by REPLACE(SOURCE_LOCATION_GID,'TRINA.','')";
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
				if (!_isNullOrEmpty(zujianShipLineData[j].PACKAGED_ITEM)) {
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
				if (!_isNullOrEmpty(zujianShipLineData[j].POWER)) {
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
					zujianShipLineData[j].POWER = (power == '') ? zujianShipLineData[j].POWER : power;
					logmsg("power===========" + power);
				}
				if (!_isNullOrEmpty(zujianShipLineData[j].STALL)) {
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
				zujianShipLineData[j].MOBILE_NO = _isNullOrEmpty(zujianShipLineData[j].MOBILE_NO) ? ' ' : zujianShipLineData[j].MOBILE_NO;
				zujianShipLineData[j].put("attribute12",key);
			}
			logmsg("====zujianShipLineData==2==" + zujianShipLineData);
			var zujianShipLineDataSource = new ListMapDataSource(zujianShipLineData);
			zujianShipLineMap.put(key, zujianShipLineDataSource);
			// 2.3.2、货物信息--品名/托数/单托毛重/单托体积/单托长/单托宽/单托高/包装单位-片数、托数取运单信息汇总
			var zujianLineSql = "SELECT PI.PACKAGED_ITEM_XID AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package AS PACKING_UNIT FROM TRI_SHIPMENT_LINE SHL LEFT JOIN SHIPMENT SH ON SH.SHIPMENT_GID = SHL.SHIPMENT_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = SHL.PACKAGED_ITEM_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SHL.PACKAGED_ITEM_XID <> 'DEFAULT' AND SHL.SCP_DELETED<>'Y' AND SH.ATTRIBUTE12 = '"+ key +"' GROUP BY PI.PACKAGED_ITEM_XID, SHL.package";
			logmsg("==========zujianLineSql========" + zujianLineSql);
			var zujianLineData = queryService.jdbcTemplate.queryForList(zujianLineSql);
			logmsg("==========zujianLineData====1====" + zujianLineData);
			var total_pallet_weight = 0;
			var total_pallet_volume = 0;
			for (var j = 0; j < zujianLineData.length; j++) {
				zujianLineData[j].PALLET_NUM = _isNullOrEmpty(zujianLineData[j].PALLET_NUM) ? '0' : zujianLineData[j].PALLET_NUM.toString();
				zujianLineData[j].TOTAL_PCS = _isNullOrEmpty(zujianLineData[j].TOTAL_PCS) ? '0' : zujianLineData[j].TOTAL_PCS.toString();
				zujianLineData[j].FREE_PCS = _isNullOrEmpty(zujianLineData[j].FREE_PCS) ? '0' : zujianLineData[j].FREE_PCS.toString();
				// logmsg("==========zujianLineData[j].TOTAL_PCS=====1===" + zujianLineData[j].TOTAL_PCS);
				// logmsg("==========zujianLineData[j].FREE_PCS========" + zujianLineData[j].FREE_PCS);
				zujianLineData[j].TOTAL_PCS = (zujianLineData[j].TOTAL_PCS - zujianLineData[j].FREE_PCS).toString();
				// logmsg("==========zujianLineData[j].TOTAL_PCS=====2===" + zujianLineData[j].TOTAL_PCS);
				zujianLineData[j].put("attribute12",key);
				//查询长宽高、大小包装
				var hwl_sql = "select PKG.PKG_LENGTH, PKG.PKG_WIDTH, PKG.PKG_HEIGHT, PKG.PKG_WEIGHT from tri_sku_package_v PKG where sku = '"+ zujianLineData[j].GOODS_NAME +"'";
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
			zujianHeadData[0].TOTAL_WEIGHT = new BigDecimal(_isNullOrEmpty(total_pallet_weight) ? 0 : total_pallet_weight);
			zujianHeadData[0].TOTAL_VOLUME = new BigDecimal(_isNullOrEmpty(total_pallet_volume) ? 0 : parseFloat(total_pallet_volume).toFixed(4));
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

common.getInlandLiaojianMeandateScp = function(queryService,reportService,rows){
// function getInlandLiaojianMeandate(queryService,reportService,rows) {
	var inlandLiaojianMeandateData = common.hashMap();
	// 1、区分去重提单号，并进行组件和料件分组
	var attribute12_liaojian_map = common.hashMap();
	var attribute12_liaojian_str = '';
	for (var i = 0; i < rows.length; i++) {
		if (rows[i].parcel_zone == '国内料件') {
			if (!attribute12_liaojian_map[rows[i].attribute12]) {
				attribute12_liaojian_map[rows[i].attribute12] = rows[i];
				attribute12_liaojian_str = attribute12Str(attribute12_liaojian_str,rows[i].attribute12);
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
	var liaojianHeadDataSql = "SELECT SPT.ATTRIBUTE12,NVL(SPT.ATTRIBUTE14,' ') AS REMARK,SPT.SHIPMENT_GID,SER.LOCATION_NAME AS SER_NAME, DECODE(ODR.STUFF_LOCATION_GID,NULL,NVL(SL.DESCRIPTION, SL.LOCATION_XID),NVL(SLB.DESCRIPTION, SLB.LOCATION_XID)) AS PICKUP_ADDR, (SPT.ATTRIBUTE_DATE2 + TO_NUMBER(SYSDATE - VPD.GMT_SYSDATE)) AS PICKUP_DATE, NVl(ODR.IMPORT_LICENSE_NUMBER,DECODE(ODR.ORDER_RELEASE_TYPE_GID,'TRINA.国内料件',DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE12||'-'||SL.ATTRIBUTE13,SLB.ATTRIBUTE12||'-'||SLB.ATTRIBUTE13),DECODE(ODR.STUFF_LOCATION_GID,NULL,SL.ATTRIBUTE2||'-'||SL.ATTRIBUTE3,SLB.ATTRIBUTE2||'-'||SLB.ATTRIBUTE3)))  AS PICKUP_CONTACT, NVL(DL.DESCRIPTION, DL.LOCATION_XID) AS DELIVERY_ADDR, NVL(ODR.ATTRIBUTE14,DL.ATTRIBUTE2||'-'||DL.ATTRIBUTE3)  AS DELIVERY_CONTACT FROM SHIPMENT SPT LEFT JOIN LOCATION SL ON SL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.CONTAINER_PICKUP_LOC_GID, SPT.SOURCE_LOCATION_GID) LEFT JOIN LOCATION DL ON DL.LOCATION_GID = DECODE(SPT.ATTRIBUTE_NUMBER4, '3', SPT.SOURCE_LOCATION_GID, SPT.DEST_LOCATION_GID) LEFT JOIN LOCATION SER ON SER.LOCATION_GID=SPT.SERVPROV_GID LEFT JOIN ORDER_MOVEMENT OM ON OM.SHIPMENT_GID = SPT.SHIPMENT_GID LEFT JOIN ORDER_RELEASE ODR ON ODR.ORDER_RELEASE_GID=OM.ORDER_RELEASE_GID LEFT JOIN LOCATION SLB ON SLB.LOCATION_GID=ODR.STUFF_LOCATION_GID LEFT JOIN LOCATION DLB ON DLB.LOCATION_GID=ODR.DESTUFF_LOCATION_GID WHERE SPT.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SPT.ATTRIBUTE12 in ("+ attribute12_liaojian_str +") AND ROWNUM <= 1";
	liaojianHeadData = queryService.jdbcTemplate.queryForList(liaojianHeadDataSql);
	logmsg("====liaojianHeadData====" + liaojianHeadData);
	// 2.2、查询主报表其他数据--品名/托数/单托毛重/单托体积/总毛重/总体积/单托长/单托宽/单托高/包装单位--片数、托数取运单信息汇总
	// for (var i = 0; i < liaojianHeadData.length; i++) {
	// 	var lioajianHeadOtherDataSql = "SELECT SUM(PALLET_NUM) AS PALLET_NUM,SUM(NVL(PALLET_WEIGHT,0)) AS PALLET_WEIGHT,SUM(NVL(PALLET_VOLUME,0)) AS PALLET_VOLUME,SUM(NVL(TOTAL_WEIGHT,0)) AS TOTAL_WEIGHT, SUM(NVL(TOTAL_VOLUME,0)) AS TOTAL_VOLUME FROM (SELECT distinct NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, ROUND(SU.ATTRIBUTE_NUMBER2, 2) AS PALLET_WEIGHT, ROUND(SU.ATTRIBUTE_NUMBER3, 2) AS PALLET_VOLUME, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER2,2) AS TOTAL_WEIGHT, ROUND(SU.SHIP_UNIT_COUNT*SU.ATTRIBUTE_NUMBER3,2) AS TOTAL_VOLUME, SU.UNIT_LENGTH AS PALLET_LENGTH, SU.UNIT_WIDTH AS PALLET_WIDTH, SU.UNIT_HEIGHT AS PALLET_HEIGHT, PI.ATTRIBUTE3 AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ liaojianHeadData[i].attribute12 +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT')";
	// 	var liaojianHeadOtherData = queryService.jdbcTemplate.queryForList(lioajianHeadOtherDataSql);
	// 	if (liaojianHeadOtherData.size() > 0) {
	// 		for (var key in liaojianHeadOtherData[0]) {
	// 			liaojianHeadData[i].put(key,liaojianHeadOtherData[0].get(key));
	// 		}
	// 	}
	// }
	// 2023-04-14 scp来的数据，去运单上的数据
	for (var i = 0; i < liaojianHeadData.length; i++) {
		var lioajianHeadOtherDataSql = "SELECT SUM(SHIP.TOTAL_SHIP_UNIT_COUNT) AS PALLET_NUM,SUM(SHIP.TOTAL_ITEM_PACKAGE_COUNT) AS TOTAL_PCS,SUM(SHIP.TOTAL_WEIGHT) AS TOTAL_WEIGHT,SUM(SHIP.TOTAL_VOLUME) AS TOTAL_VOLUME FROM SHIPMENT SHIP WHERE SHIP.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SHIP.ATTRIBUTE12 = '"+ liaojianHeadData[i].attribute12 +"'"
		var liaojianHeadOtherData = queryService.jdbcTemplate.queryForList(lioajianHeadOtherDataSql);
		if (liaojianHeadOtherData.size() > 0) {
			liaojianHeadOtherData[0].PALLET_NUM = _isNullOrEmpty(liaojianHeadOtherData[0].PALLET_NUM) ? '0' : liaojianHeadOtherData[0].PALLET_NUM.toString();
			liaojianHeadOtherData[0].TOTAL_PCS = _isNullOrEmpty(liaojianHeadOtherData[0].TOTAL_PCS) ? '0' : liaojianHeadOtherData[0].TOTAL_PCS.toString();
			for (var key in liaojianHeadOtherData[0]) {
				liaojianHeadData[i].put(key,liaojianHeadOtherData[0].get(key));
			}
		}
		var sour_sql = "select loc1.description,loc1.attribute2,loc1.attribute3 from tri_shipment_line shipl left join location loc1 on loc1.location_gid = shipl.source_location_gid where shipl.shipment_gid in (select shipment_gid from shipment where attribute12 = '"+ liaojianHeadData[i].attribute12 +"') and shipl.packaged_item_xid <> 'DEFAULT' group by loc1.description,loc1.attribute2,loc1.attribute3";
		var sour_list = queryService.jdbcTemplate.queryForList(sour_sql);
		var dest_sql = "select loc2.description,loc2.attribute2,loc2.attribute3 from tri_shipment_line shipl left join location loc2 on loc2.location_gid = shipl.dest_location_gid where shipl.shipment_gid in (select shipment_gid from shipment where attribute12 = '"+ liaojianHeadData[i].attribute12 +"') and shipl.packaged_item_xid <> 'DEFAULT' group by loc2.description,loc2.attribute2,loc2.attribute3";
		var dest_list = queryService.jdbcTemplate.queryForList(dest_sql);
		if (sour_list.length > 0) {
			var pickup_addr = '';
			var pickup_contact = '';
			for (var j = 0; j < sour_list.length; j++) {
				var sour_description = _isNullOrEmpty(sour_list[j].description) ? '' : sour_list[j].description;
				var sour_linkman = _isNullOrEmpty(sour_list[j].attribute2) ? '' : sour_list[j].attribute2;
				var sour_tel = _isNullOrEmpty(sour_list[j].attribute3) ? '' : sour_list[j].attribute3;
				var sour_contact = '';
				if (sour_linkman != '' && sour_tel == '') {
					sour_contact = sour_linkman;
				}else if (sour_linkman == '' && sour_tel != '') {
					sour_contact = sour_tel;
				}else if (sour_linkman != '' && sour_tel != '') {
					sour_contact = sour_linkman + '-' +sour_tel;
				}
				if (pickup_addr == '') {
					pickup_addr = sour_description;
				}else {
					if (sour_description != '') {
						pickup_addr = pickup_addr + '\t\n' + sour_description;
					}
				}
				if (sour_contact != '') {
					if (pickup_contact == '') {
						pickup_contact = sour_contact
					}else {
						pickup_contact = pickup_contact + '\t\n' + sour_contact
					}
				}
			}
			if (delivery_addr != '') {
				liaojianHeadData[i].PICKUP_ADDR = pickup_addr;
			}
			if (delivery_contact != '') {
				liaojianHeadData[i].PICKUP_CONTACT = pickup_contact;
			}
		}
		if (dest_list.length > 0) {
			var delivery_addr = '';
			var delivery_contact = '';
			for (var j = 0; j < dest_list.length; j++) {
				var dest_description = _isNullOrEmpty(dest_list[j].description) ? '' : dest_list[j].description;
				var dest_linkman = _isNullOrEmpty(dest_list[j].attribute2) ? '' : dest_list[j].attribute2;
				var dest_tel = _isNullOrEmpty(dest_list[j].attribute3) ? '' : dest_list[j].attribute3;
				var dest_contact = '';
				if (dest_linkman != '' && dest_tel == '') {
					dest_contact = dest_linkman;
				}else if (dest_linkman == '' && dest_tel != '') {
					dest_contact = dest_tel;
				}else if (dest_linkman != '' && dest_tel != '') {
					dest_contact = dest_linkman + '-' +dest_tel;
				}
				if (delivery_addr == '') {
					delivery_addr = dest_description;
				}else {
					if (dest_description != '') {
						delivery_addr = delivery_addr + '\t\n' + dest_description;
					}
				}
				if (dest_contact != '') {
					if (delivery_contact == '') {
						delivery_contact = dest_contact
					}else {
						delivery_contact = delivery_contact + '\t\n' + dest_contact
					}
				}
			}
			if (delivery_addr != '') {
				liaojianHeadData[i].DELIVERY_ADDR = delivery_addr;
			}
			if (delivery_contact != '') {
				liaojianHeadData[i].DELIVERY_CONTACT = delivery_contact;
			}
		}
	}
	// 2.3、查询两个子报表数据--组件仅有一种货物，货物总托总片数通过运输信息汇总
	for (var key in attribute12_liaojian_map) {
		logmsg("====key====" + key);
		// 2.3.1、运单信息--运单号/车型/车号/司机/手机号/总片数/托数/档位/仓库备注/其他备注
		// var liaojianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7)||' '||RG.ATTRIBUTE17 AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TARIFF_ORGANIZATION_NAME AS STALL, SH.ATTRIBUTE14 AS STORE_REMARK, SH.TERM_LOCATION_TEXT AS OTHER_REMARK, SOU.LOCATION_NAME AS SOURCE_LOCATION, DES.LOCATION_NAME AS DESTINATION_LOCATION FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON  SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN LOCATION SOU ON SOU.LOCATION_GID = SH.SOURCE_LOCATION_GID LEFT JOIN LOCATION DES ON DES.LOCATION_GID = SH.DEST_LOCATION_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"'";
		// var liaojianShipLineData = queryService.jdbcTemplate.queryForList(liaojianShipLineSql);
		// var total_pallet_num = 0;
		// var total_pcs = 0;
		// for (var j = 0; j < liaojianShipLineData.length; j++) {
		// 	liaojianShipLineData[j].put("attribute12",key);
		// 	if (!checkNullOrUndefinde(liaojianShipLineData[j].PALLET_NUM)) {
		// 		total_pallet_num = total_pallet_num + liaojianShipLineData[j].PALLET_NUM;
		// 	}
		// 	if (!checkNullOrUndefinde(liaojianShipLineData[j].TOTAL_PCS)) {
		// 		total_pcs = total_pcs + liaojianShipLineData[j].TOTAL_PCS;
		// 	}
		// 	// total_pallet_num = total_pallet_num + (checkNullOrUndefinde(liaojianShipLineData[j].PALLET_NUM) ? 0 : liaojianShipLineData[j].PALLET_NUM);
		// 	// total_pcs = total_pcs + (checkNullOrUndefinde(liaojianShipLineData[j].TOTAL_PCS) ? 0 : liaojianShipLineData[j].TOTAL_PCS);
		// 	logmsg("====liaojianShipLineData[j].PALLET_NUM====" + liaojianShipLineData[j].PALLET_NUM);
		// 	logmsg("====liaojianShipLineData[j].TOTAL_PCS====" + liaojianShipLineData[j].TOTAL_PCS);
		// 	logmsg("====total_pallet_num1====" + total_pallet_num);
		// 	logmsg("====total_pcs1====" + total_pcs);
		// }
		var liaojianShipLineSql = "SELECT SH.SHIPMENT_XID AS SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7) || ' ' || RG.ATTRIBUTE17 AS VEHICLE_TYPE, SH.ATTRIBUTE11 AS PLATE_NO, SH.ATTRIBUTE9 AS DRIVER_NO, SH.ATTRIBUTE10 AS MOBILE_NO, SH.ATTRIBUTE6 AS CUSTOMER, SH.TOTAL_ITEM_PACKAGE_COUNT AS TOTAL_PCS, SH.TOTAL_SHIP_UNIT_COUNT AS PALLET_NUM, SH.TERM_LOCATION_TEXT AS OTHER_REMARK, NVL((LISTAGG(PI.PACKAGED_ITEM_XID, '/') WITHIN GROUP(ORDER BY PI.PACKAGED_ITEM_XID)), '') AS PACKAGED_ITEM, NVL((LISTAGG(SOU.LOCATION_XID, '/') WITHIN GROUP(ORDER BY SOU.LOCATION_NAME)), '') AS SOURCE_LOCATION, NVL((LISTAGG(DES.LOCATION_NAME, '/') WITHIN GROUP(ORDER BY DES.LOCATION_NAME)), '') AS DESTINATION_LOCATION FROM SHIPMENT SH LEFT JOIN RATE_GEO RG ON SH.RATE_GEO_GID = RG.RATE_GEO_GID LEFT JOIN TRI_SHIPMENT_LINE SHL ON SHL.SHIPMENT_GID = SH.SHIPMENT_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = SHL.PACKAGED_ITEM_GID LEFT JOIN LOCATION SOU ON SOU.LOCATION_GID = SH.SOURCE_LOCATION_GID LEFT JOIN LOCATION DES ON DES.LOCATION_GID = SH.DEST_LOCATION_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SH.ATTRIBUTE12 = '"+ key +"' AND PI.PACKAGED_ITEM_XID <> 'DEFAULT' GROUP BY SH.SHIPMENT_XID, SUBSTR(SH.FIRST_EQUIPMENT_GROUP_GID, 7), SH.ATTRIBUTE11, SH.ATTRIBUTE9, SH.ATTRIBUTE10, SH.ATTRIBUTE6, SH.TOTAL_ITEM_PACKAGE_COUNT, SH.TOTAL_SHIP_UNIT_COUNT, SH.TERM_LOCATION_TEXT, RG.ATTRIBUTE17, SOU.LOCATION_NAME, DES.LOCATION_NAME"
		logmsg("====liaojianShipLineSql==1==" + liaojianShipLineSql);
		var liaojianShipLineData = queryService.jdbcTemplate.queryForList(liaojianShipLineSql);
		logmsg("====liaojianShipLineData==1==" + liaojianShipLineData);
		for (var j = 0; j < liaojianShipLineData.length; j++) {
			// 去重
			if (!_isNullOrEmpty(liaojianShipLineData[j].SOURCE_LOCATION)) {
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
			if (!_isNullOrEmpty(liaojianShipLineData[j].DESTINATION_LOCATION)) {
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
		// var liaojianLineSql = "SELECT GOODS_NAME,SUM(PALLET_NUM) AS PALLET_NUM,SUM(PALLET_WEIGHT) AS PALLET_WEIGHT, SUM(PALLET_VOLUME) AS PALLET_VOLUME,SUM(PALLET_LENGTH) AS PALLET_LENGTH, SUM(PALLET_WIDTH) AS PALLET_WIDTH,SUM(PALLET_HEIGHT) AS PALLET_HEIGHT,MAX(PACKING_UNIT) AS PACKING_UNIT FROM (SELECT NVL(PI.DESCRIPTION, PI.PACKAGED_ITEM_XID) AS GOODS_NAME, SU.SHIP_UNIT_COUNT AS PALLET_NUM, NVL(ROUND(SU.ATTRIBUTE_NUMBER2, 2),0) AS PALLET_WEIGHT, NVL(ROUND(SU.ATTRIBUTE_NUMBER3, 2),0) AS PALLET_VOLUME, NVL(SU.UNIT_LENGTH,0) AS PALLET_LENGTH, NVL(SU.UNIT_WIDTH,0) AS PALLET_WIDTH, NVL(SU.UNIT_HEIGHT,0) AS PALLET_HEIGHT, NVL(PI.ATTRIBUTE3,'') AS PACKING_UNIT FROM ORDER_MOVEMENT OM LEFT JOIN SHIP_UNIT SU ON SU.ORDER_RELEASE_GID = OM.ORDER_RELEASE_GID LEFT JOIN SHIP_UNIT_LINE SUL ON SU.SHIP_UNIT_GID = SUL.SHIP_UNIT_GID AND SUL.SHIP_UNIT_LINE_NO = '1' LEFT JOIN ORDER_RELEASE_LINE ORL ON SUL.ORDER_RELEASE_LINE_GID = ORL.ORDER_RELEASE_LINE_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = ORL.PACKAGED_ITEM_GID WHERE OM.SHIPMENT_GID IN(SELECT SHIPMENT_GID FROM SHIPMENT WHERE ATTRIBUTE_NUMBER4 IN ('1', '3') AND ATTRIBUTE12 = '"+ key +"') AND PI.PACKAGED_ITEM_XID <> 'DEFAULT') GROUP BY GOODS_NAME";
		// var liaojianLineData = queryService.jdbcTemplate.queryForList(liaojianLineSql);
		// for (var j = 0; j < liaojianLineData.length; j++) {
		// 	liaojianLineData[j].put("attribute12",key);
		// 	liaojianLineData[j].PALLET_NUM = _isNullOrEmpty(total_pallet_num) ? 0 : total_pallet_num;
		// 	liaojianLineData[j].TOTAL_PCS = _isNullOrEmpty(total_pcs) ? 0 : total_pcs;
		// }
		var liaojianLineSql = "SELECT PI.PACKAGED_ITEM_XID AS GOODS_NAME, SUM(SHL.PALLETS) AS PALLET_NUM, SUM(SHL.QTY) AS TOTAL_PCS, SUM(SHL.FREE_QTY) AS FREE_PCS, SUM(SHL.WEIGHT) AS PALLET_WEIGHT, SUM(SHL.VOLUME) AS PALLET_VOLUME, '' AS PALLET_LENGTH, '' AS PALLET_WIDTH, '' AS PALLET_HEIGHT, SHL.package AS PACKING_UNIT FROM TRI_SHIPMENT_LINE SHL LEFT JOIN SHIPMENT SH ON SH.SHIPMENT_GID = SHL.SHIPMENT_GID LEFT JOIN PACKAGED_ITEM PI ON PI.PACKAGED_ITEM_GID = SHL.PACKAGED_ITEM_GID WHERE SH.ATTRIBUTE_NUMBER4 IN ('1', '3') AND SHL.PACKAGED_ITEM_XID <> 'DEFAULT' AND SH.ATTRIBUTE12 = '"+ key +"' GROUP BY PI.PACKAGED_ITEM_XID, SHL.package";
		logmsg("==========liaojianLineSql========" + liaojianLineSql);
		var liaojianLineData = queryService.jdbcTemplate.queryForList(liaojianLineSql);
		logmsg("==========liaojianLineData====1====" + liaojianLineData);
		var total_pallet_weight = 0;
		var total_pallet_volume = 0;
		for (var j = 0; j < liaojianLineData.length; j++) {
			liaojianLineData[j].PALLET_NUM = _isNullOrEmpty(liaojianLineData[j].PALLET_NUM) ? '0' : liaojianLineData[j].PALLET_NUM.toString();
			// liaojianLineData[j].TOTAL_PCS = _isNullOrEmpty(liaojianLineData[j].TOTAL_PCS) ? '0' : liaojianLineData[j].TOTAL_PCS.toString();
			// liaojianLineData[j].FREE_PCS = _isNullOrEmpty(liaojianLineData[j].FREE_PCS) ? '0' : liaojianLineData[j].FREE_PCS.toString();
			liaojianLineData[j].put("attribute12",key);
			//查询长宽高、大小包装
			var hwl_sql = "select PKG.PKG_LENGTH, PKG.PKG_WIDTH, PKG.PKG_HEIGHT, PKG.PKG_WEIGHT from tri_sku_package_v PKG where sku = '"+ liaojianLineData[j].GOODS_NAME +"'";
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
		liaojianHeadData[0].TOTAL_WEIGHT = new BigDecimal(_isNullOrEmpty(total_pallet_weight) ? 0 : total_pallet_weight);
		liaojianHeadData[0].TOTAL_VOLUME = new BigDecimal(_isNullOrEmpty(total_pallet_volume) ? 0 : parseFloat(total_pallet_volume).toFixed(4));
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
