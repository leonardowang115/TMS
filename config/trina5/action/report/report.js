function logmsg(msg) {
    common.getLogger("**********report.js**********").info(msg);
}

var StringBuilder = Java.type("java.lang.StringBuilder");
var HSSFSheet = Java.type("org.apache.poi.hssf.usermodel.HSSFSheet");
var HSSFRow =Java.type("org.apache.poi.hssf.usermodel.HSSFRow");
var HSSFRichTextString =Java.type("org.apache.poi.hssf.usermodel.HSSFRichTextString");
var HSSFFont =Java.type("org.apache.poi.hssf.usermodel.HSSFFont");
var HSSFDataFormat =Java.type("org.apache.poi.hssf.usermodel.HSSFDataFormat");
var HSSFCellStyle =Java.type("org.apache.poi.hssf.usermodel.HSSFCellStyle");
var HSSFCell =Java.type("org.apache.poi.hssf.usermodel.HSSFCell");
var HSSFWorkbook =Java.type("org.apache.poi.hssf.usermodel.HSSFWorkbook");
var CellRangeAddress =Java.type("org.apache.poi.ss.util.CellRangeAddress");
var RegionUtil = Java.type("org.apache.poi.ss.util.RegionUtil");
var CellRangeAddressList = Java.type("org.apache.poi.ss.util.CellRangeAddressList");
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType");
var Font=Java.type("org.apache.poi.ss.usermodel.Font");
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors");

//CMBU财务运单汇总报表-所有数据导出
servletActions.cmbuFinanceBsRportSearchExcelOut = function($, queryName, request, httpResponse){
  logger.info("======cmbuFinanceBsRportSearchExcelOut======开始======")
  var rows = request.body.selectedRows;
  logger.info("======rows======" + rows);
  if (rows.length <= 0) {
    throw '请勾选至少一条数据导出'
  }
  //一、数据查询

  //二、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet("sheet1"); //创建sheet页
  //一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(0, 12*256);//列宽---运单号
  sheet1.setColumnWidth(1, 12*256);//列宽---订单类型-新
  sheet1.setColumnWidth(2, 12*256);//列宽---业务类型-新
  sheet1.setColumnWidth(3, 12*256);//列宽---确认状态
  sheet1.setColumnWidth(4, 12*256);//列宽---当前节点-新
  sheet1.setColumnWidth(5, 12*256);//列宽---运单类型
  sheet1.setColumnWidth(6, 12*256);//列宽---审批状态
  sheet1.setColumnWidth(7, 12*256);//列宽---结算单处理阶段
  sheet1.setColumnWidth(8, 12*256);//列宽---执行BU
  sheet1.setColumnWidth(9, 12*256);//列宽---提单号
  sheet1.setColumnWidth(10, 12*256);//列宽---OPI.No
  sheet1.setColumnWidth(11, 12*256);//列宽---托书号/订舱号
  sheet1.setColumnWidth(12, 12*256);//列宽---SO
  sheet1.setColumnWidth(13, 12*256);//列宽---PO
  sheet1.setColumnWidth(14, 12*256);//列宽---对账单号
  sheet1.setColumnWidth(15, 12*256);//列宽---销售区域
  sheet1.setColumnWidth(16, 12*256);//列宽---项目代码
  sheet1.setColumnWidth(17, 12*256);//列宽---项目名称
  sheet1.setColumnWidth(18, 12*256);//列宽---客户
  sheet1.setColumnWidth(19, 12*256);//列宽---终端客户
  sheet1.setColumnWidth(20, 12*256);//列宽---成本中心
  sheet1.setColumnWidth(21, 12*256);//列宽---计划总功率
  sheet1.setColumnWidth(22, 12*256);//列宽---报价形式
  sheet1.setColumnWidth(23, 12*256);//列宽---wms是否出库
  sheet1.setColumnWidth(24, 12*256);//列宽---出库功率
  sheet1.setColumnWidth(25, 12*256);//列宽---运费总额
  sheet1.setColumnWidth(26, 12*256);//列宽---币种
  sheet1.setColumnWidth(27, 12*256);//列宽---要求提货时间
  sheet1.setColumnWidth(28, 12*256);//列宽---实际提货时间
  sheet1.setColumnWidth(29, 12*256);//列宽---实际到达（进港）时间
  sheet1.setColumnWidth(30, 12*256);//列宽---实际签收时间
  sheet1.setColumnWidth(31, 12*256);//列宽---POD上传时间-新
  sheet1.setColumnWidth(32, 12*256);//列宽---ETD
  sheet1.setColumnWidth(33, 12*256);//列宽---ETA
  sheet1.setColumnWidth(34, 12*256);//列宽---起运港
  sheet1.setColumnWidth(35, 12*256);//列宽---目的港
  sheet1.setColumnWidth(36, 12*256);//列宽---航线
  sheet1.setColumnWidth(37, 12*256);//列宽---贸易条款
  // sheet1.setColumnWidth(34, 12*256);//列宽---订单类型
  sheet1.setColumnWidth(38, 12*256);//列宽---线路
  sheet1.setColumnWidth(39, 12*256);//列宽---发货点名称
  sheet1.setColumnWidth(40, 12*256);//列宽---发货城市
  sheet1.setColumnWidth(41, 12*256);//列宽---发货省份
  sheet1.setColumnWidth(42, 12*256);//列宽---目的地名称
  sheet1.setColumnWidth(43, 12*256);//列宽---目的城市
  sheet1.setColumnWidth(44, 12*256);//列宽---目的省份
  sheet1.setColumnWidth(45, 12*256);//列宽---车型/箱型
  sheet1.setColumnWidth(46, 12*256);//列宽---总毛重
  sheet1.setColumnWidth(47, 12*256);//列宽---总托数
  sheet1.setColumnWidth(48, 12*256);//列宽---产品族
  sheet1.setColumnWidth(49, 12*256);//列宽---片数
  sheet1.setColumnWidth(50, 12*256);//列宽---结算公司
  sheet1.setColumnWidth(51, 12*256);//列宽---供应商标识
  sheet1.setColumnWidth(52, 12*256);//列宽---SLL
  sheet1.setColumnWidth(53, 12*256);//列宽---MODE(多式联运)
  sheet1.setColumnWidth(54, 12*256);//列宽---运单创建时间
  sheet1.setColumnWidth(55, 12*256);//列宽---订单创建工号
  sheet1.setColumnWidth(56, 12*256);//列宽---订单创建人
  sheet1.setColumnWidth(57, 12*256);//列宽---物流审批时间-xxx
  sheet1.setColumnWidth(58, 12*256);//列宽---物流审批工号
  sheet1.setColumnWidth(59, 12*256);//列宽---物流审批人
  sheet1.setColumnWidth(60, 12*256);//列宽---国内陆运费率选定时间
  sheet1.setColumnWidth(61, 12*256);//列宽---国际拖车费率选定时间
  sheet1.setColumnWidth(62, 12*256);//列宽---localCharge费率选定时间
  sheet1.setColumnWidth(63, 12*256);//列宽---海运费率选定时间
  sheet1.setColumnWidth(64, 12*256);//列宽---国际目的段费率选定时间
  sheet1.setColumnWidth(65, 12*256);//列宽---收货地区域-新
  sheet1.setColumnWidth(66, 12*256);//列宽---销售类型-新
  sheet1.setColumnWidth(67, 12*256);//列宽---签收片数-新
  sheet1.setColumnWidth(68, 12*256);//列宽---签收总功率-新

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["运单号", "订单类型", "业务类型", "确认状态", "当前节点", "运单类型", "审批状态", "结算单处理阶段", "执行BU", "提单号", "OPI.No", "托书号/订舱号", "SO", "PO", "对账单号", "销售区域", "项目代码", "项目名称", "客户", "终端客户", "成本中心", "计划总功率", "报价形式", "wms是否出库", "出库功率", "运费总额", "币种", "要求提货时间", "实际提货时间", "实际到达（进港）时间", "实际签收时间", "POD上传时间", "ETD", "ETA", "起运港", "目的港", "航线", "贸易条款", "线路", "发货点名称", "发货城市", "发货省份", "目的地名称", "目的城市", "目的省份", "车型/箱型", "总毛重", "总托数", "产品族", "片数", "结算公司", "供应商标识", "SLL", "MODE(多式联运)", "运单创建时间", "订单创建工号", "订单创建人", "物流审批时间", "物流审批工号", "物流审批人", "国内陆运费率选定时间", "国际拖车费率选定时间", "localCharge费率选定时间", "海运费率选定时间", "国际目的段费率选定时间", "收货地区域", "销售类型", "签收片数", "签收总功率"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
    //b、数据行处理
  var value_title_list = ["shipment_no", "order_type", "business_type", "confirm_status_label", "current_node_label", "shipment_type_label", "audit_status_label", "settlement_stage_label", "execute_bu", "bl_no", "pi_no", "booking_no", "sos", "erp_return_pos", "checkbook_ids", "sales_area", "project_code", "project_name", "customer_name", "terminal_customer", "cost_center", "total_mw", "quotation_form_label", "is_outgoing_label", "total_outbound_power", "cost", "currency", "early_pickup_date", "local_atd", "local_ata", "customer_sign_time", "pod_upload_time", "m_etd", "m_eta", "port_of_source_location_name", "port_of_dest_location_name", "route", "inco_term", "shipment_name", "source_location_name", "source_location_city", "source_location_province", "dest_location_name", "dest_location_city", "dest_location_province", "equipment", "gw", "total_outbound_pallets", "part_nos", "total_outbound_qty", "clearing_company", "full_name", "shipowner", "multimodal_transport_label", "bs_insert_date", "insert_user", "insert_user_name", "log_audit_date", "log_audit_user", "log_audit_user_name", "land_rate_time", "trailer_rate_time", "local_charge_rate_time", "ocean_rate_time", "ocean_dest_rate_time", "dest_zone", "channel", "total_sign_qty", "total_sign_power"];
  var rowNum = 1;
  var cellStyle2 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var cellStyle3 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var dataFormat = workbook.createDataFormat();
  cellStyle3.setDataFormat(dataFormat.getFormat("0.0000"));
  for (var i = 0; i < rows.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    var cellStyle;
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      if(k==21 || k==24 || k==25 || k==46 || k==47 || k==49 || k==67 || k==68){
          cellStyle = cellStyle3;
      }else{
          cellStyle = cellStyle2;
      }
      rown_cellk.setCellStyle(cellStyle);
      var value = common.isNullOrEmpty(rows[i].get(value_title_list[k])) ? '' : rows[i].get(value_title_list[k]).toString();
      if(k==21 || k==24 || k==25 || k==46 || k==47 || k==49 || k==67 || k==68){
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
      }else if(k==27 || k==28 || k==29 || k==30 || k==31 || k==32 || k==33 || k==54 || k==60 || k==61 || k==62 || k==63 || k==64){
        logmsg("============[k]==========" + k);
        logmsg("============value_title_list[k]==========" + value_title_list[k]);
        logmsg("============value==========" + value);
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:common.getNewDayToDayStr(new Date(value)));
      }else{
        rown_cellk.setCellValue(value);
      }
    }
    rowNum++;
  }
  //冻结第一、二行
  sheet1.createFreezePane(0, 1);

  //五、导出
  var nowDate = new Date()
  var nowDateString = common.getNewDayToDayWithOutTimeStr(nowDate).toString().replaceAll('-','');
  var nowDateTime = nowDate.getTime()

  var fileName = "SPBUoutPutExcel-"+ nowDateString + '-' + nowDateTime +".xls"
  httpResponse.setContentType("application/octet-stream");
  httpResponse.setHeader("Content-disposition", "attachment;filename="+fileName);
  httpResponse.flushBuffer();
  workbook.write(httpResponse.getOutputStream());
  workbook.close();
  logger.info("======cmbuFinanceBsRportSearchExcelOut======结束======")
}
servletActions.cmbuFinanceBsRportSearchExcelOut.action="cmbuFinanceBsRportSearchExcelOut"
servletActions.cmbuFinanceBsRportSearchExcelOut.transaction = true
servletActions.cmbuFinanceBsRportSearchExcelOut.transactionTimeout = 30000


function createCellStyleFun(workbook,is_bold,backgroundColor,fontColor,frame_left,frame_top,frame_right,frame_bottom,fontName,fontHeight) {
  var style = workbook.createCellStyle();

  style.setAlignment(HorizontalAlignment.CENTER); //水平居中
  style.setVerticalAlignment(VerticalAlignment.CENTER); //垂直居中
  style.setWrapText(true);//设置自动换行

  if (frame_top) {
    style.setBorderTop(BorderStyle.THIN);// 上边框
    // style.setBorderTop(BorderStyle.BORDER_THIN);// 上边框
  }
  if (frame_right) {
    style.setBorderRight(BorderStyle.THIN);// 右边框
  }
  if (frame_bottom) {
    style.setBorderBottom(BorderStyle.THIN);// 下边框
  }
  if (frame_left) {
    style.setBorderLeft(BorderStyle.THIN);// 左边框
  }

  if (backgroundColor == 'grey_25_percent') {
    //设置背景颜色
    style.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if(backgroundColor == 'yellow'){
    style.setFillForegroundColor(IndexedColors.YELLOW.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'pale_blue') {
    style.setFillForegroundColor(IndexedColors.PALE_BLUE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'light_turquoise') {
    style.setFillForegroundColor(IndexedColors.LIGHT_TURQUOISE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'light_orange') {
    style.setFillForegroundColor(IndexedColors.LIGHT_ORANGE.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }else if (backgroundColor == 'tan') {
    style.setFillForegroundColor(IndexedColors.TAN.getIndex());
    style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
  }

  var font = workbook.createFont();  //创建字体
  if (is_bold) {  //是否加粗字体
    // font.setBoldweight(HSSFFont.BOLDWEIGHT_BOLD);
    font.setBold(true);
  }
  //默认字体为宋体
  font.setFontName(fontName);
  //设置字体大小
  font.setFontHeight(fontHeight);  //20=1
  // //设置字体颜色
  if (fontColor == 'red') {
    font.setColor(IndexedColors.RED.getIndex());
  }
  // //设置字体斜体
  // font.setItalic(true);
  // //设置字体下划线
  // font.setUnderline(Font.U_SINGLE);
  // //设置字体上标下标
  // font.setTypeOffset(Font.SS_SUPER);
  // //设置字体删除线
  // font.setStrikeout(true);
  style.setFont(font);

  return style;
}


//CMBU结算单导出
servletActions.cmbuFinanceSettlementExcelOut = function($, queryName, request, httpResponse){
  logger.info("======cmbuFinanceSettlementExcelOut======开始======")
  var rows = request.body.selectedRows;
  logger.info("======rows======" + rows);
  if (rows.length <= 0) {
    throw '请勾选至少一条数据导出'
  }
  //一、数据查询及处理
  // 1、按结算单运单号分别查询
  var bsNoStr = '';
  var bsNoStrCount1 = 0;
  var bsNoStrCount2 = 0;
  var allDataList = common.arrayList();
  var allLineDataList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    bsNoStrCount1++;
    bsNoStrCount2++;
    if (bsNoStrCount1 <= 999) {
      if (bsNoStr == '') {
        bsNoStr = "'" + rows[i].shipment_no + "'";
      }else {
        bsNoStr = bsNoStr + ",'" + rows[i].shipment_no + "'";
      }
    }else {
      var sql = "select * from cmbu_fin_settlement_view where shipment_no in ("+ bsNoStr +")";
      var list = $.queryService.jdbcTemplate.queryForList(sql);
      var lineSql = "select line.shipment_no,LISTAGG(distinct t.category4, '/') WITHIN GROUP(ORDER BY t.category4) as product1, LISTAGG(distinct line.product_code, '/') WITHIN GROUP(ORDER BY line.product_code) as product2 from tri_tm_shipment_line line left join tri_md_product t on t.code = line.product_code where line.shipment_no in ("+ bsNoStr +") group by line.shipment_no"
      var lineList = $.queryService.jdbcTemplate.queryForList(lineSql);
      allLineDataList.addAll(lineList);
      allDataList.addAll(list);
      bsNoStrCount1 = 0;
      bsNoStr = "'" + rows[i].shipment_no + "'";
    }

    if (bsNoStrCount2 == rows.length && bsNoStr != '') {
      var sql = "select * from cmbu_fin_settlement_view where shipment_no in ("+ bsNoStr +")";
      var list = $.queryService.jdbcTemplate.queryForList(sql);
      var lineSql = "select line.shipment_no,LISTAGG(distinct t.category4, '/') WITHIN GROUP(ORDER BY t.category4) as product1, LISTAGG(distinct line.product_code, '/') WITHIN GROUP(ORDER BY line.product_code) as product2 from tri_tm_shipment_line line left join tri_md_product t on t.code = line.product_code where line.shipment_no in ("+ bsNoStr +") group by line.shipment_no"
      var lineList = $.queryService.jdbcTemplate.queryForList(lineSql);
      allLineDataList.addAll(lineList);
      allDataList.addAll(list);
      bsNoStrCount1 = 0;
      bsNoStr = '';
    }
  }

  for (var i = 0; i < allDataList.length; i++) {
    for (var j = 0; j < allLineDataList.length; j++) {
      if (allLineDataList[j].shipment_no == allDataList[i].shipment_no) {
        allDataList[i].item_goods = !common.isNullOrEmpty(allLineDataList[j].product1) ? allLineDataList[j].product1 : (!common.isNullOrEmpty(allLineDataList[j].product2) ? allLineDataList[j].product2 : allDataList[i].item_goods)
        break;
      }
    }
  }

  //二、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet("sheet1"); //创建sheet页
  //一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(0, 12*256);//列宽---运单号
  sheet1.setColumnWidth(1, 12*256);//列宽---提单号
  sheet1.setColumnWidth(2, 12*256);//列宽---运单类型
  sheet1.setColumnWidth(3, 12*256);//列宽---审批状态
  sheet1.setColumnWidth(4, 12*256);//列宽---处理阶段
  sheet1.setColumnWidth(5, 12*256);//列宽---结算公司
  sheet1.setColumnWidth(6, 12*256);//列宽---内部结算公司
  sheet1.setColumnWidth(7, 12*256);//列宽---成本中心
  sheet1.setColumnWidth(8, 12*256);//列宽---销售类型
  sheet1.setColumnWidth(9, 12*256);//列宽---销售区域
  sheet1.setColumnWidth(10, 12*256);//列宽---预算号
  sheet1.setColumnWidth(11, 12*256);//列宽---起始地
  sheet1.setColumnWidth(12, 12*256);//列宽---目的地
  sheet1.setColumnWidth(13, 12*256);//列宽---客户
  sheet1.setColumnWidth(14, 12*256);//列宽---运费总金额
  sheet1.setColumnWidth(15, 12*256);//列宽---运费头币种
  sheet1.setColumnWidth(16, 12*256);//列宽---明细金额
  sheet1.setColumnWidth(17, 12*256);//列宽---基础费用总和
  sheet1.setColumnWidth(18, 12*256);//列宽---额外费用总和
  sheet1.setColumnWidth(19, 12*256);//列宽---补差费用总和
  sheet1.setColumnWidth(20, 12*256);//列宽---异常费用总和
  sheet1.setColumnWidth(21, 12*256);//列宽---运费明细币种
  sheet1.setColumnWidth(22, 12*256);//列宽---出库功率
  sheet1.setColumnWidth(23, 12*256);//列宽---计划总功率
  sheet1.setColumnWidth(24, 12*256);//列宽---贸易条款
  sheet1.setColumnWidth(25, 12*256);//列宽---PI号
  sheet1.setColumnWidth(26, 12*256);//列宽---eflow号
  sheet1.setColumnWidth(27, 12*256);//列宽---订单类型
  sheet1.setColumnWidth(28, 12*256);//列宽---业务类型
  sheet1.setColumnWidth(29, 12*256);//列宽---多式联运
  sheet1.setColumnWidth(30, 12*256);//列宽---货物名称
  sheet1.setColumnWidth(31, 12*256);//列宽---采购审核时间
  sheet1.setColumnWidth(32, 12*256);//列宽---创建用户
  sheet1.setColumnWidth(33, 12*256);//列宽---物流审核人
  sheet1.setColumnWidth(34, 12*256);//列宽---审批意见
  sheet1.setColumnWidth(35, 12*256);//列宽---订单号
  sheet1.setColumnWidth(36, 12*256);//列宽---物流供应商全称
  sheet1.setColumnWidth(37, 12*256);//列宽---车型/箱型
  sheet1.setColumnWidth(38, 12*256);//列宽---运输方式
  sheet1.setColumnWidth(39, 12*256);//列宽---当前节点
  sheet1.setColumnWidth(40, 12*256);//列宽---签收日期
  sheet1.setColumnWidth(41, 12*256);//列宽---POD上传时间
  sheet1.setColumnWidth(42, 12*256);//列宽---要求提货日期
  sheet1.setColumnWidth(43, 12*256);//列宽---对账单号
  sheet1.setColumnWidth(44, 12*256);//列宽---po号

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["运单号", "提单号", "运单类型", "审批状态", "处理阶段", "结算公司", "内部结算公司","成本中心", "销售类型", "销售区域", "预算号", "起始地", "目的地", "客户","运费总金额", "运费头币种", "明细总金额", "基础费用总和", "额外费用总和", "补差费用总和", "异常费用总和", "运费明细币种", "出库功率", "计划总功率", "贸易条款", "PI号", "eflow号", "订单类型", "业务类型", "多式联运", "货物名称", "采购审核时间", "创建用户", "物流审核人", "审批意见", "订单号", "物流供应商全称", "车型/箱型", "运输方式", "当前节点", "签收日期", "POD上传时间", "要求提货日期", "对账单号", "po号"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
    //b、数据行处理
  var value_title_list = ["shipment_no", "bl_no", "shipment_type_label", "audit_status_label", "settlement_stage_label", "clearing_company_label","inner_clearing_company", "cost_center_label", "channel", "sales_area", "budget_number_label", "source_location_name", "dest_location_name","customer_name" ,"total_actual_cost", "currency_head", "total_cost", "total_base_cost1", "total_extra_cost1", "total_adjustment_cost1", "total_abnormal_cost1", "currency_label", "total_outbound_power", "power", "inco_term", "pi_no", "eflow", "order_type", "business_type", "multimodal_transport_label", "item_goods", "pur_audit_date", "insert_user_label", "log_audit_user_label", "approval_opinion", "order_no", "carrier_full_name", "equipment", "transport_mode_label", "current_node_label", "customer_sign_time", "pod_upload_time", "early_pickup_date", "checkbook_ids", "erp_return_pos"];
  var rowNum = 1;
  var cellStyle2 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var cellStyle3 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var dataFormat = workbook.createDataFormat();
  cellStyle3.setDataFormat(dataFormat.getFormat("0.0000"));
  for (var i = 0; i < allDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    var cellStyle;
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      if(k==14 || k==16 || k==17 || k==18 || k==19 || k==20 || k==22 || k==23){
          cellStyle = cellStyle3;
      }else{
          cellStyle = cellStyle2;
      }
      rown_cellk.setCellStyle(cellStyle);
      var value = common.isNullOrEmpty(allDataList[i].get(value_title_list[k])) ? '' : allDataList[i].get(value_title_list[k]).toString();
      if(k==14 || k==16 || k==17 || k==18 || k==19 || k==20 || k==22 || k==23){
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
      }else if(k==31 || k==40 || k==41 || k==42 ){
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:common.getNewDayToDayStr(new Date(value)));
      }else{
        rown_cellk.setCellValue(value);
      }
    }
    rowNum++;
  }
  //冻结第一、二行
  sheet1.createFreezePane(0, 1);

  //五、导出
  var nowDate = new Date()
  var nowDateString = common.getNewDayToDayWithOutTimeStr(nowDate).toString().replaceAll('-','');
  var nowDateTime = nowDate.getTime()

  var fileName = "outPutExcel-"+ nowDateString + '-' + nowDateTime +".xls"
  httpResponse.setContentType("application/octet-stream");
  httpResponse.setHeader("Content-disposition", "attachment;filename="+fileName);
  httpResponse.flushBuffer();
  workbook.write(httpResponse.getOutputStream());
  workbook.close();
  logger.info("======cmbuFinanceSettlementExcelOut======结束======")
}
servletActions.cmbuFinanceSettlementExcelOut.action="cmbuFinanceSettlementExcelOut"
servletActions.cmbuFinanceSettlementExcelOut.transaction = true
servletActions.cmbuFinanceSettlementExcelOut.transactionTimeout = 30000

//CMBU/MMBU运单在途上报信息导出
servletActions.cmbuReportDataExcelOut = function($, queryName, request, httpResponse){
  logmsg("======cmbuReportDataExcelOut======开始======")
  var rows = request.body.selectedRows;
  logger.info("======rows======" + rows);
  if (rows.length <= 0) {
    throw '请勾选至少一条数据导出'
  }

  //一、数据查询及处理
  //1、数据查询
  var bsIdSet = new java.util.HashSet();
  var bsIdList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    bsIdSet.add(rows[i].shipment_id)
  }
  bsIdSet.forEach(function (bsId) {
      bsIdList.add(bsId);
  })
  if (bsIdList.length > 0) {
    var datasSql = "select * from cmbu_day_report_view where shipment_id in "+bsIdList.toString().replace("[","(").replace("]",")")+ " order by shipment_no desc"
    var datas = $.queryService.jdbcTemplate.queryForList(datasSql);
    logmsg("=========datas===============" + datas)

    //2、数据处理和过滤
    //2.1、按运单号分组
    var dataByBsNoMap = common.hashMap();
    var reportExplainByBsNoMap = common.hashMap();
    for (var i = 0; i < datas.length; i++) {
      if (!common.isNullOrEmpty(datas[i].report_time)) {
        datas[i].put("insert_user_label", (!common.isNullOrEmpty(datas[i].insert_user_label) ? datas[i].insert_user_label.toString().replace('DEFAULT.', '') : ''));
        datas[i].put("report_time_gettime", new Date(datas[i].report_time).getTime());
        datas[i].put("equipment", datas[i].equipment + ' ' + (datas[i].is_high_speed == '1' ? '高速' : '非高速'));//车型字段
        datas[i].put("product", (!common.isNullOrEmpty(datas[i].product_power) ? datas[i].product_power.toString().split('-')[0] : ''));
        datas[i].put("power", (!common.isNullOrEmpty(datas[i].product_power) ? datas[i].product_power.toString().split('-')[1] : '0'));
        if (!dataByBsNoMap[datas[i].shipment_no]) {
          var list = common.arrayList();
          list.add(datas[i])
          dataByBsNoMap.put(datas[i].shipment_no, list);
        }else {
          dataByBsNoMap[datas[i].shipment_no].add(datas[i]);
        }

        if (!common.isNullOrEmpty(datas[i].report_explain)) {
          if (!reportExplainByBsNoMap[datas[i].shipment_no]) {
            var map = common.hashMap();
            map.put("report_explains", datas[i].report_explain+';')
            map.put(datas[i].report_explain, 1)
            reportExplainByBsNoMap.put(datas[i].shipment_no, map)
          }else {
            var map = reportExplainByBsNoMap[datas[i].shipment_no];
            if (!map[datas[i].report_explain]) {
              map.put("report_explains", map.report_explains+'\n'+datas[i].report_explain+';')
              map.put(datas[i].report_explain, 1)
              reportExplainByBsNoMap.put(datas[i].shipment_no, map)
            }
          }
        }
      }
    }
    logmsg("reportExplainByBsNoMap===========" + reportExplainByBsNoMap);

    //2.2、按上报时间正排序(从小到大)
    var allDataList = common.arrayList();
    var maxLength = 0;
    for (var key in dataByBsNoMap) {
      // logmsg("=========dataByBsNoMap.get(key)============11========" + dataByBsNoMap.get(key))
      sort(dataByBsNoMap.get(key));//正排序(从小到大)
      logmsg("dataByBsNoMap.get(key)===========" + dataByBsNoMap.get(key));
      // logmsg("=========dataByBsNoMap.get(key)============22========" + dataByBsNoMap.get(key))
      var list = dataByBsNoMap.get(key)
      //一次处理:去除相同上报日期只保留一个
      var lastReportDate = common.getNewDayToDayWithOutTimeStr(new Date(list[0].report_time))
      var list2 = common.arrayList();
      var list3 = common.arrayList();
      for (var i = 0; i < list.length; i++) {
        var reportDate = common.getNewDayToDayWithOutTimeStr(new Date(list[i].report_time))
        if (reportDate == lastReportDate) {
          list2.add(list[i])
        }else {
          sortDesc(list2);
          list3.addAll(list2);
          list2.clear();
          list2.add(list[i])
          lastReportDate = reportDate;
        }

        if (i == list.length-1 && list2.length > 0) {
          sortDesc(list2);
          list3.addAll(list2);
          list2.clear();
        }
      }

      var lastReportDate1 = common.getNewDayToDayWithOutTimeStr(new Date(list[0].report_time))
      for (var i = 1; i < list3.length; i++) {
        var reportDate1 = common.getNewDayToDayWithOutTimeStr(new Date(list3[i].report_time))
        if (reportDate1 == lastReportDate1) {
          list3.remove(i);
          i--;
        }else {
          lastReportDate1 = reportDate1;
        }
      }
      maxLength = maxLength>list3.length ? maxLength : list3.length;

      //二次处理:合并为一行
      var row = list3[0];
      for (var i = 0; i < list3.length; i++) {
        row.put("day_date"+i, list3[i].report_location)
      }
      row.put("index", allDataList.length+1)
      allDataList.add(row);
    }

    //二、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet("sheet1"); //创建sheet页
    var columnCount = 29 + maxLength;
    // logmsg("=========maxLength===============" + maxLength)
    // logmsg("=========columnCount===============" + columnCount)
    for (var i = 0; i < columnCount; i++) {
      //一个字符256列宽-一个汉字占两个字符
      if (i == 0) {
        sheet1.setColumnWidth(i, 6*256);//序号-列宽
      }else if (i == 1) {
        sheet1.setColumnWidth(i, 18*256);//客户名称-列宽
      }else if (i == 3) {
        sheet1.setColumnWidth(i, 18*256);//委托书号-列宽
      }else if (i == 4) {
        sheet1.setColumnWidth(i, 18*256);//PI-列宽
      }else if (i == 20) {
        sheet1.setColumnWidth(i, 20*256);//到货状态-列宽
      }else if (i == (21+maxLength)) {
        sheet1.setColumnWidth(i, 18*256);//在途异常情况备注-列宽
      }else if (i == (22+maxLength)) {
        sheet1.setColumnWidth(i, 18*256);//签收异常情况备注-列宽
      }else if (i == (23+maxLength)) {
        sheet1.setColumnWidth(i, 20*256);//收货地址-列宽
      }else if (i > 20 && i <21+maxLength) {
        sheet1.setColumnWidth(i, 16*256);//收货地址-列宽
      }else {
        sheet1.setColumnWidth(i, 12*256);//列宽
      }
    }

    //三、设置style
    //四、填充数据
      // a、首行数据
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = common.arrayList()
    cell0Value_list.add("序号");
    cell0Value_list.add("客户名称");
    cell0Value_list.add("运单号");
    cell0Value_list.add("委托书号");
    cell0Value_list.add("PI");
    cell0Value_list.add("车牌号");
    cell0Value_list.add("司机姓名");
    cell0Value_list.add("司机电话");
    cell0Value_list.add("承运商");
    cell0Value_list.add("始发地");
    cell0Value_list.add("目的地");
    cell0Value_list.add("要求提货日期");
    cell0Value_list.add("要求到达日期");
    cell0Value_list.add("总托数");
    cell0Value_list.add("总数量");
    cell0Value_list.add("功率");
    cell0Value_list.add("总功率");
    cell0Value_list.add("运输车型");
    cell0Value_list.add("型号");
    cell0Value_list.add("实际签收时间(POD)");
    cell0Value_list.add("到货状态(已提货/在途/已到货/已签收)");
    for (var i = 0; i < maxLength; i++) {
      cell0Value_list.add('第' + convertToChinese(i+1) + '天在途位置');
    }
    cell0Value_list.add("在途异常情况备注");
    cell0Value_list.add("签收异常情况备注");
    cell0Value_list.add("收货地址");
    cell0Value_list.add("具体收货标段");
    cell0Value_list.add("创建人");
    cell0Value_list.add("运单创建时间");
    cell0Value_list.add("运单类型");
    cell0Value_list.add("销售类型");
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,true,'pale_blue','字体颜色',true,true,true,true,'宋体',200); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
      var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
      row0_cell.setCellStyle(cell0Style1);
      row0_cell.setCellValue(cell0Value);
      cell0Value_count++;
    })
      //b、数据行处理
    var value_title_list = common.arrayList();
    value_title_list.add("index");
    value_title_list.add("customer_name_label");
    value_title_list.add("shipment_no");
    value_title_list.add("bl_no");
    value_title_list.add("pi_no");
    value_title_list.add("truck_no");
    value_title_list.add("driver_name");
    value_title_list.add("driver_tel");
    value_title_list.add("carrier");
    value_title_list.add("source_location_name");
    value_title_list.add("dest_location_name");
    value_title_list.add("early_pickup_date");
    value_title_list.add("local_eta");
    value_title_list.add("pallets");
    value_title_list.add("qty");
    value_title_list.add("power");
    value_title_list.add("total_power");
    value_title_list.add("equipment");
    value_title_list.add("product");
    value_title_list.add("customer_sign_time");
    value_title_list.add("current_node_label");
    for (var i = 0; i < maxLength; i++) {
      value_title_list.add("day_date"+i);
    }
    value_title_list.add("report_explains")
    value_title_list.add("ie_remark")
    value_title_list.add("description")
    value_title_list.add("具体收货标段")
    value_title_list.add("insert_user_label")
    value_title_list.add("insert_date")
    value_title_list.add("order_type")
    value_title_list.add("channel")
    var rowNum = 1;
    var cellStyle2 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',180);
    var cellStyle3 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',180);
    var dataFormat = workbook.createDataFormat();
    cellStyle3.setDataFormat(dataFormat.getFormat("0.0000"));
    for (var i = 0; i < allDataList.length; i++) {
      if (reportExplainByBsNoMap[allDataList[i].shipment_no]) {
        logmsg("reportExplainByBsNoMap[allDataList[i].shipment_no]===========" + reportExplainByBsNoMap[allDataList[i].shipment_no]);
        logmsg("reportExplainByBsNoMap[allDataList[i].shipment_no].report_explains===========" + reportExplainByBsNoMap[allDataList[i].shipment_no].report_explains);
        allDataList[i].put("report_explains", reportExplainByBsNoMap[allDataList[i].shipment_no].report_explains)
      }
      // 创建数据行对象
      var rown = sheet1.createRow(rowNum);
      var cellStyle;
      // 根据顺序设置style及填写数据
      for (var k = 0; k < value_title_list.length; k++) {
        var rown_cellk = rown.createCell(k);
        if(k==13 || k==14 || k==15 || k==16){
            cellStyle = cellStyle3;
        }else{
            cellStyle = cellStyle2;
        }
        rown_cellk.setCellStyle(cellStyle);
        var value = common.isNullOrEmpty(allDataList[i].get(value_title_list[k])) ? '' : allDataList[i].get(value_title_list[k]).toString();
        if(k==13 || k==14 || k==15 || k==16){
          // logmsg("========value=====1===" + value);
          rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
        }else if(k==11 || k==12 || k==19 || k==26+maxLength){
          // logmsg("========value=====2===" + value);
          rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:common.getNewDayToDayWithOutTimeStr(new Date(value)));
        }else{
          rown_cellk.setCellValue(value);
        }
      }
      rowNum++;
    }
    //冻结第一、二行
    sheet1.createFreezePane(0, 1);

    //五、导出
    var nowDate = new Date()
    var nowDateString = common.getNewDayToDayWithOutTimeStr(nowDate).toString().replaceAll('-','');
    var nowDateTime = nowDate.getTime()

    var fileName = "outPutExcel-"+ nowDateString + '-' + nowDateTime +".xls"
    httpResponse.setContentType("application/octet-stream");
    httpResponse.setHeader("Content-disposition", "attachment;filename="+fileName);
    httpResponse.flushBuffer();
    workbook.write(httpResponse.getOutputStream());
    workbook.close();
  }

  logmsg("======cmbuReportDataExcelOut======结束======")
}
servletActions.cmbuReportDataExcelOut.action="cmbuReportDataExcelOut"
servletActions.cmbuReportDataExcelOut.transaction = true
servletActions.cmbuReportDataExcelOut.transactionTimeout = 30000

// 鸡尾酒排序算法for上报时间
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
      if (arr[j].report_time_gettime > arr[j + 1].report_time_gettime) {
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
      if (arr[j - 1].report_time_gettime > arr[j].report_time_gettime) {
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

// 鸡尾酒排序算法for上报时间-倒序
function sortDesc(arr) {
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
      if (arr[j].report_time_gettime < arr[j + 1].report_time_gettime) {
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
      if (arr[j - 1].report_time_gettime < arr[j].report_time_gettime) {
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

//阿拉伯数字转汉字
function convertToChinese(number){
  // logmsg("===========number=====1===" + number)
  if (common.isNullOrEmpty(number)) {
    throw '请输入数字'
  }
  if (number.toString().indexOf('.') >= 0) {
    throw '请输入正整数'
  }
  if (number.toString().length > 5) {
    throw '请输入5位以下正整数'
  }
  var numbersChinese = ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
  var unitsChinese = ["", "十", "百", "千", "万", "亿"];

  if (number == 0) {
    return numbersChinese[0];
  }
  // if (number < 10) {
  //   return numbersChinese[number-1];
  // }

  var chineseNumber = new StringBuilder();
  var zero = false; // 标记是否需要插入零
  var unitIndex = 0; // 用于记录当前的单位（十、百、千等）

  while (number > 0) {
      var part = number % 10; // 获取当前最低位的数字
      // logmsg("===========part========" + part)
      if (part == 0) {
        if (zero) {
          chineseNumber.insert(0, numbersChinese[0]); // 在前面插入零
          zero = false;
        }
      } else {
        zero = true; // 重置零的标记
        chineseNumber.insert(0, numbersChinese[part] + unitsChinese[unitIndex]); // 插入数字和单位
      }
      unitIndex++; // 移动到下一个单位
      number = Math.floor(number / 10); // 移除已处理的最低位数字
      // logmsg("===========number=====2===" + number)
  }
  var returnStr = chineseNumber.toString();
  return (returnStr == '一十' ? '十' : returnStr);
}

// 立即生成本日提货进度记录
actions.runRecordCmbuInlandDayLoadInformationAction = function($,namespace,request,response){
  logmsg("==========runRecordCmbuInlandDayLoadInformationAction========start=======")
  common.runRecordCmbuInlandDayLoadInformation($);
  response.code = 'none';
  response.message = '操作成功'
  logmsg("==========runRecordCmbuInlandDayLoadInformationAction=========end========")
}



//CMBU分摊结果导出
servletActions.cmbuSettlementCostShareExcelOut = function($, queryName, request, httpResponse){
  logger.info("======cmbuSettlementCostShareExcelOut======开始======")
  var rows = request.body.selectedRows;
  logger.info("======rows======" + rows);
  if (rows.length <= 0) {
    throw '请勾选至少一条数据导出'
  }
  //一、数据查询及处理
  // 1、按结算单运单号分别查询
  var bsNoStr = '';
  var bsNoStrCount1 = 0;
  var bsNoStrCount2 = 0;
  var allDataList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    bsNoStrCount1++;
    bsNoStrCount2++;
    if (bsNoStrCount1 <= 999) {
      if (bsNoStr == '') {
        bsNoStr = "'" + rows[i].shipment_no + "'";
      }else {
        bsNoStr = bsNoStr + ",'" + rows[i].shipment_no + "'";
      }
    }else {
      var shareSql = "select b.bl_no,b.booking_no,b.shipment_no,c1.label as shipment_type_label,c2.label as audit_status_label,c3.label as settlement_stage_label,b.order_no,a.clearing_company,c4.label as cost_classification_label,a.rate_item,a.tax_rate,a.accounting_subject,a.cost_center,a.erp_cost_type,a.budget_number,a.cost,a.original_cost,a.share_proportion,a.currency,b.source_location_name,b.dest_location_name,b.equipment,c5.label as insert_user_label,b.pi_no,b.carrier,c6.label as is_hb_label,a.checkbook_id,a.erp_return from tri_tm_settlement_cost_share a left join tri_tm_settlement b on a.shipment_no = b.shipment_no left join tri_choice c1 on c1.value = b.shipment_type and c1.category = 'lane_type' left join tri_choice c2 on c2.value = b.audit_status and c2.category = 'audit_status' left join tri_choice c3 on c3.value = b.settlement_stage and c3.category = 'settlement_stage' left join tri_choice c4 on c4.value = a.cost_classification and c4.category = 'cost_classification' left join tri_choice c5 on c5.value = b.insert_user and c5.category = 'user_id' left join tri_choice c6 on c6.value = a.is_hb and c6.category = '是否' where b.shipment_no in ("+ bsNoStr +")"
      var lineList = $.queryService.jdbcTemplate.queryForList(shareSql);
      allDataList.addAll(lineList);
      bsNoStrCount1 = 0;
      bsNoStr = "'" + rows[i].shipment_no + "'";
    }

    if (bsNoStrCount2 == rows.length && bsNoStr != '') {
      var shareSql = "select b.bl_no,b.booking_no,b.shipment_no,c1.label as shipment_type_label,c2.label as audit_status_label,c3.label as settlement_stage_label,b.order_no,a.clearing_company,c4.label as cost_classification_label,a.rate_item,a.tax_rate,a.accounting_subject,a.cost_center,a.erp_cost_type,a.budget_number,a.cost,a.original_cost,a.share_proportion,a.currency,b.source_location_name,b.dest_location_name,b.equipment,c5.label as insert_user_label,b.pi_no,b.carrier,c6.label as is_hb_label,a.checkbook_id,a.erp_return from tri_tm_settlement_cost_share a left join tri_tm_settlement b on a.shipment_no = b.shipment_no left join tri_choice c1 on c1.value = b.shipment_type and c1.category = 'lane_type' left join tri_choice c2 on c2.value = b.audit_status and c2.category = 'audit_status' left join tri_choice c3 on c3.value = b.settlement_stage and c3.category = 'settlement_stage' left join tri_choice c4 on c4.value = a.cost_classification and c4.category = 'cost_classification' left join tri_choice c5 on c5.value = b.insert_user and c5.category = 'user_id' left join tri_choice c6 on c6.value = a.is_hb and c6.category = '是否' where b.shipment_no in ("+ bsNoStr +")"
      var lineList = $.queryService.jdbcTemplate.queryForList(shareSql);
      allDataList.addAll(lineList);
      bsNoStrCount1 = 0;
      bsNoStr = '';
    }
  }

  //二、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet("sheet1"); //创建sheet页
  //一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(0, 12*256);//列宽---提单号
  sheet1.setColumnWidth(1, 12*256);//列宽---订舱号
  sheet1.setColumnWidth(2, 12*256);//列宽---运单号
  sheet1.setColumnWidth(3, 12*256);//列宽---运单类型
  sheet1.setColumnWidth(4, 12*256);//列宽---审批状态
  sheet1.setColumnWidth(5, 12*256);//列宽---处理阶段
  sheet1.setColumnWidth(6, 12*256);//列宽---订单号
  sheet1.setColumnWidth(7, 12*256);//列宽---账套
  sheet1.setColumnWidth(8, 12*256);//列宽---费用分类
  sheet1.setColumnWidth(9, 12*256);//列宽---费用名称
  sheet1.setColumnWidth(10, 12*256);//列宽---税率
  sheet1.setColumnWidth(11, 12*256);//列宽---会计科目
  sheet1.setColumnWidth(12, 12*256);//列宽---成本中心
  sheet1.setColumnWidth(13, 12*256);//列宽---ERP费用类型
  sheet1.setColumnWidth(14, 12*256);//列宽---预算号
  sheet1.setColumnWidth(15, 12*256);//列宽---金额
  sheet1.setColumnWidth(16, 12*256);//列宽---原始金额
  sheet1.setColumnWidth(17, 12*256);//列宽---分摊比例
  sheet1.setColumnWidth(18, 12*256);//列宽---币种
  sheet1.setColumnWidth(19, 12*256);//列宽---起始地
  sheet1.setColumnWidth(20, 12*256);//列宽---目的地
  sheet1.setColumnWidth(21, 12*256);//列宽---车型
  sheet1.setColumnWidth(22, 12*256);//列宽---订舱人员
  sheet1.setColumnWidth(23, 12*256);//列宽---PI
  sheet1.setColumnWidth(24, 12*256);//列宽---承运商
  sheet1.setColumnWidth(25, 12*256);//列宽---是否后补费用
  sheet1.setColumnWidth(26, 12*256);//列宽---对账单号
  sheet1.setColumnWidth(27, 12*256);//列宽---PO号

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["提单号", "订舱号", "运单号", "运单类型", "审批状态", "处理阶段", "订单号", "账套", "费用分类", "费用名称", "税率", "会计科目", "成本中心", "ERP费用类型", "预算号", "金额", "原始金额", "分摊比例", "币种", "起始地", "目的地", "车型", "订舱人员", "PI", "承运商", "是否后补费用", "对账单号", "PO号"];
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
    //b、数据行处理
  var value_title_list = ["bl_no", "booking_no", "shipment_no", "shipment_type_label", "audit_status_label", "settlement_stage_label", "order_no", "clearing_company", "cost_classification_label", "rate_item", "tax_rate", "accounting_subject", "cost_center", "erp_cost_type", "budget_number", "cost", "original_cost", "share_proportion", "currency", "source_location_name", "dest_location_name", "equipment", "insert_user_label", "pi_no", "carrier", "is_hb_label", "checkbook_id", "erp_return"];
  var rowNum = 1;
  var cellStyle2 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var cellStyle3 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var dataFormat = workbook.createDataFormat();
  cellStyle3.setDataFormat(dataFormat.getFormat("0.00"));
  for (var i = 0; i < allDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    var cellStyle;
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      if(k==15 || k==16 || k==17 ){
          cellStyle = cellStyle3;
      }else{
          cellStyle = cellStyle2;
      }
      rown_cellk.setCellStyle(cellStyle);
      var value = common.isNullOrEmpty(allDataList[i].get(value_title_list[k])) ? '' : allDataList[i].get(value_title_list[k]).toString();
      if(k==15 || k==16 || k==17 ){
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
      }else{
        rown_cellk.setCellValue(value);
      }
    }
    rowNum++;
  }
  //冻结第一、二行
  sheet1.createFreezePane(0, 1);

  //五、导出
  var nowDate = new Date()
  var nowDateString = common.getNewDayToDayWithOutTimeStr(nowDate).toString().replaceAll('-','');
  var nowDateTime = nowDate.getTime()

  var fileName = "outPutExcel-"+ nowDateString + '-' + nowDateTime +".xls"
  httpResponse.setContentType("application/octet-stream");
  httpResponse.setHeader("Content-disposition", "attachment;filename="+fileName);
  httpResponse.flushBuffer();
  workbook.write(httpResponse.getOutputStream());
  workbook.close();
  logger.info("======cmbuSettlementCostShareExcelOut======结束======")
}
servletActions.cmbuSettlementCostShareExcelOut.action="cmbuSettlementCostShareExcelOut"
servletActions.cmbuSettlementCostShareExcelOut.transaction = true
servletActions.cmbuSettlementCostShareExcelOut.transactionTimeout = 30000



//TBU海运价趋势-页面数据初始化
actions.searchTbuSeaborneRateTrends = function($,namespace,request,response){
  logger.info("======searchTbuSeaborneRateTrends======开始======")
  var sql = "select a.*,round(a.cost_sum/a.bs_count, 4) as cost from (select to_char(bs.m_atd + 1 / 3, 'yyyymm') as date_month,bs.port_of_dest_location_name,pdloc.country,pdloc.route,bs.equipment,sum(case when sc.rate_item = '海运费单价' then sc.cost else 0 end) as cost_sum,count(1) as bs_count from tri_tm_shipment bs left join tri_md_location pdloc on pdloc.id = bs.port_of_dest_location_id left join tri_tm_shipment_cost sc on sc.shipment_no = bs.shipment_no where bs.m_atd is not null and bs.equipment not in ('AIR', 'LCL')  and bs.transport_mode = '2' and bs.shipment_type = '3' and bs.inco_term not like 'F%' and bs.execute_bu = 'TBU' and (bs.m_atd+1/3)<=sysdate and to_char(sysdate, 'yyyymm')-to_char(bs.m_atd+1/3, 'yyyymm')<100 group by to_char(bs.m_atd+1/3, 'yyyymm'), bs.port_of_dest_location_name, pdloc.country, pdloc.route, bs.equipment) a order by a.port_of_dest_location_name, a.equipment"
  var list = $.queryService.jdbcTemplate.queryForList(sql);
  logger.info("======list=======" + list);

  var dataByPort = common.hashMap();
  for (var i = 0; i < list.length; i++) {
    var dataByPortKey = list[i].port_of_dest_location_name + '-' + list[i].equipment;
    if (!dataByPort[dataByPortKey]) {
      var list1 = common.arrayList();
      list1.add(list[i]);
      dataByPort.put(dataByPortKey, list1);
    }else {
      dataByPort.get(dataByPortKey).add(list[i]);
    }
  }
  logger.info("======dataByPort=======" + dataByPort);

  //获取12个月的月份数据
  var dateNow = new Date();
  var month12 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 11)
  var month1 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 10)
  var month2 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 9)
  var month3 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 8)
  var month4 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 7)
  var month5 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 6)
  var month6 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 5)
  var month7 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 4)
  var month8 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 3)
  var month9 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 2)
  var month10 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();
  dateNow = new Date();
  dateNow.setMonth(dateNow.getMonth() - 1)
  var month11 = dateNow.getFullYear().toString()+common.PrefixInteger((dateNow.getMonth()+1), 2).toString();

  logger.info("======month1=======" + month1);
  logger.info("======month2=======" + month2);
  logger.info("======month3=======" + month3);
  logger.info("======month4=======" + month4);
  logger.info("======month5=======" + month5);
  logger.info("======month6=======" + month6);
  logger.info("======month7=======" + month7);
  logger.info("======month8=======" + month8);
  logger.info("======month9=======" + month9);
  logger.info("======month10=======" + month10);
  logger.info("======month11=======" + month11);
  logger.info("======month12=======" + month12);

  var rawDataList = common.arrayList();
  for (var key in dataByPort) {
    var list1 = dataByPort.get(key);
    if (!common.isNullOrEmpty(list1)) {
      var rawDataMap = common.hashMap();
      for (var i = 0; i < list1.length; i++) {
        rawDataMap.put("port_of_dest_location_name", list1[i].port_of_dest_location_name);
        rawDataMap.put("country", list1[i].country);
        rawDataMap.put("route", list1[i].route);
        rawDataMap.put("equipment", list1[i].equipment);
        if (list1[i].date_month == month1) {
          rawDataMap.put("month1", list1[i].cost);
        }else if (list1[i].date_month == month2) {
          rawDataMap.put("month2", list1[i].cost);
        }else if (list1[i].date_month == month3) {
          rawDataMap.put("month3", list1[i].cost);
        }else if (list1[i].date_month == month4) {
          rawDataMap.put("month4", list1[i].cost);
        }else if (list1[i].date_month == month5) {
          rawDataMap.put("month5", list1[i].cost);
        }else if (list1[i].date_month == month6) {
          rawDataMap.put("month6", list1[i].cost);
        }else if (list1[i].date_month == month7) {
          rawDataMap.put("month7", list1[i].cost);
        }else if (list1[i].date_month == month8) {
          rawDataMap.put("month8", list1[i].cost);
        }else if (list1[i].date_month == month9) {
          rawDataMap.put("month9", list1[i].cost);
        }else if (list1[i].date_month == month10) {
          rawDataMap.put("month10", list1[i].cost);
        }else if (list1[i].date_month == month11) {
          rawDataMap.put("month11", list1[i].cost);
        }else if (list1[i].date_month == month12) {
          rawDataMap.put("month12", list1[i].cost);
        }
      }
      rawDataList.add(rawDataMap)
    }
  }

  logger.info("======rawDataList===1====" + rawDataList);
  sort(rawDataList)
  logger.info("======rawDataList===2====" + rawDataList);
  response.code = "dataset";
  response.data = {
    name: "rawData",
    value: {
      "rows": rawDataList
    }
  };
  logger.info("======searchTbuSeaborneRateTrends======结束======")
}



//TBU海运价趋势-按时间段导出
servletActions.exportTbuSeaborneRateTrends = function($, queryName, request, httpResponse){
  logger.info("======exportTbuSeaborneRateTrends======开始======")
  //一、数据查询
  //1、获取选择的日期区间
  var aux = request.body.aux;
  logger.info("======aux=======" + aux);
  if (common.isNullOrEmpty(aux)) {
    throw '请选择日期区间进行导出'
  }
  var start_date = aux.start_date;
  var end_date = aux.end_date;
  if (common.isNullOrEmpty(start_date)) {
    throw '请选择开始日期'
  }
  if (common.isNullOrEmpty(end_date)) {
    throw '请选择结束日期'
  }
  logger.info("======start_date=======" + start_date);
  logger.info("======end_date=======" + end_date);

  var startDateObject = new Date(start_date);
  var startDay = startDateObject.getFullYear().toString()+common.PrefixInteger((startDateObject.getMonth()+1), 2).toString()+common.PrefixInteger(startDateObject.getDate(), 2).toString();
  var startMonth = startDateObject.getFullYear().toString()+common.PrefixInteger((startDateObject.getMonth()+1), 2).toString();

  var endDateObject = new Date(end_date);
  var endDay = endDateObject.getFullYear().toString()+common.PrefixInteger((endDateObject.getMonth()+1), 2).toString()+common.PrefixInteger(endDateObject.getDate(), 2).toString();
  var endMonth = endDateObject.getFullYear().toString()+common.PrefixInteger((endDateObject.getMonth()+1), 2).toString();
  logger.info("======startMonth=======" + startMonth);
  logger.info("======endMonth=======" + endMonth);
  logger.info("======startDay=======" + startDay);
  logger.info("======endDay=======" + endDay);

  //2、根据日期区间查询数据
  var sql = "select a.*,(a.cost_sum/a.bs_count) as cost from (select to_char(bs.m_atd + 1 / 3, 'yyyymm') as date_month,bs.port_of_dest_location_name,pdloc.country,pdloc.route,bs.equipment,sum(case when sc.rate_item = '海运费单价' then sc.cost else 0 end) as cost_sum,count(1) as bs_count from tri_tm_shipment bs left join tri_md_location pdloc on pdloc.id = bs.port_of_dest_location_id left join tri_tm_shipment_cost sc on sc.shipment_no = bs.shipment_no where to_char(bs.m_atd, 'yyyymmdd') >= '"+ startDay +"' and to_char(bs.m_atd, 'yyyymmdd') <= '"+ endDay +"' and bs.m_atd is not null and bs.equipment not in ('AIR', 'LCL')  and bs.transport_mode = '2' and bs.shipment_type = '3' and bs.inco_term not like 'F%' and bs.execute_bu = 'TBU' group by to_char(bs.m_atd+1/3, 'yyyymm'), bs.port_of_dest_location_name, pdloc.country, pdloc.route, bs.equipment) a order by a.port_of_dest_location_name, a.equipment"
  logger.info("======sql=======" + sql);
  var list = $.queryService.jdbcTemplate.queryForList(sql);
  logger.info("======list=======" + list);
  if (list.length <= 0) {
    throw '未查询到数据'
  }

  var dataByPort = common.hashMap();
  for (var i = 0; i < list.length; i++) {
    var dataByPortKey = list[i].port_of_dest_location_name + '-' + list[i].equipment;
    if (!dataByPort[dataByPortKey]) {
      var list1 = common.arrayList();
      list1.add(list[i]);
      dataByPort.put(dataByPortKey, list1);
    }else {
      dataByPort.get(dataByPortKey).add(list[i]);
    }
  }
  logger.info("======dataByPort=======" + dataByPort);

  //3、获取月份差量
  var year1 = startDateObject.getFullYear();
  var month1 = startDateObject.getMonth(); // 注意月份是从0开始的，所以实际月份要加1
  var year2 = endDateObject.getFullYear();
  var month2 = endDateObject.getMonth(); // 注意月份是从0开始的，所以实际月份要加1

  var totalMonths1 = year1 * 12 + month1;
  var totalMonths2 = year2 * 12 + month2;

  var monthCount = totalMonths2 - totalMonths1 + 1;
  logger.info("======monthCount=======" + monthCount);

  //3、获取月份列表
  var monthList = common.arrayList();
  for (var i = 0; i < monthCount; i++) {
    var date = new Date(start_date);
    date.setMonth(date.getMonth() + i)
    var month = date.getFullYear().toString()+common.PrefixInteger((date.getMonth()+1), 2).toString();
    monthList.add(month);
  }
  logger.info("======monthList=======" + monthList);

  //5、处理标题行list
  var cell0Value_list = common.arrayList();
  cell0Value_list.add("目的地");
  cell0Value_list.add("国家");
  cell0Value_list.add("航线");
  cell0Value_list.add("箱型");
  cell0Value_list.addAll(monthList);
  logger.info("======cell0Value_list=======" + cell0Value_list);

  //6、处理数据字段名list
  var value_title_list = common.arrayList();
  value_title_list.add("port_of_dest_location_name");
  value_title_list.add("country");
  value_title_list.add("route");
  value_title_list.add("equipment");
  value_title_list.addAll(monthList);
  logger.info("======value_title_list=======" + value_title_list);

  //7、处理数据信息
  var rawDataList = common.arrayList();
  for (var key in dataByPort) {
    var list1 = dataByPort.get(key);
    if (!common.isNullOrEmpty(list1)) {
      var rawDataMap = common.hashMap();
      for (var i = 0; i < list1.length; i++) {
        rawDataMap.put("port_of_dest_location_name", list1[i].port_of_dest_location_name);
        rawDataMap.put("country", list1[i].country);
        rawDataMap.put("route", list1[i].route);
        rawDataMap.put("equipment", list1[i].equipment);
        for (var j = 0; j < monthList.length; j++) {
          if (list1[i].date_month == monthList[j]) {
            rawDataMap.put(monthList[j], list1[i].cost);
          }
        }
      }
      rawDataList.add(rawDataMap)
    }
  }
  logger.info("======rawDataList===1====" + rawDataList);
  sort(rawDataList)
  logger.info("======rawDataList===2====" + rawDataList);

  //二、创建工作簿
  var workbook = new HSSFWorkbook();  //创建工作簿
  var sheet1 = workbook.createSheet("sheet1"); //创建sheet页
  //一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(0, 12*256);//列宽---目的地
  sheet1.setColumnWidth(1, 12*256);//列宽---国家
  sheet1.setColumnWidth(2, 12*256);//列宽---航线
  for (var i = 0; i < monthCount; i++) {
    var sheet1Index = i+3;
    logger.info("======sheet1Index=======" + sheet1Index);
    sheet1.setColumnWidth(sheet1Index, 12*256);//列宽---月份
  }

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_count = 0;
  var cell0Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  var cell0Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
  cell0Value_list.forEach(function(cell0Value){
    var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
    row0_cell.setCellStyle(cell0Style1);
    row0_cell.setCellValue(cell0Value);
    cell0Value_count++;
  })
    //b、数据行处理
  var rowNum = 1;
  var cellStyle2 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var cellStyle3 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var dataFormat = workbook.createDataFormat();
  cellStyle3.setDataFormat(dataFormat.getFormat("0.0000"));
  for (var i = 0; i < rawDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    var cellStyle;
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      if(k>3){
          cellStyle = cellStyle3;
      }else{
          cellStyle = cellStyle2;
      }
      rown_cellk.setCellStyle(cellStyle);
      var value = common.isNullOrEmpty(rawDataList[i].get(value_title_list[k])) ? '' : rawDataList[i].get(value_title_list[k]).toString();
      if(k>3){
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
      }else{
        rown_cellk.setCellValue(value);
      }
    }
    rowNum++;
  }
  //冻结第一、二行
  sheet1.createFreezePane(0, 0);

  //五、导出
  var nowDate = new Date()
  var nowDateString = common.getNewDayToDayWithOutTimeStr(nowDate).toString().replaceAll('-','');
  var nowDateTime = nowDate.getTime()

  var fileName = "TBU Seaborne freight rate trends-"+ nowDateString + '-' + nowDateTime +".xls"
  httpResponse.setContentType("application/octet-stream");
  httpResponse.setHeader("Content-disposition", "attachment;filename="+fileName);
  httpResponse.flushBuffer();
  workbook.write(httpResponse.getOutputStream());
  workbook.close();
  logger.info("======exportTbuSeaborneRateTrends======结束======")
}
servletActions.exportTbuSeaborneRateTrends.action="exportTbuSeaborneRateTrends"
servletActions.exportTbuSeaborneRateTrends.transaction = true
servletActions.exportTbuSeaborneRateTrends.transactionTimeout = 30000


// 鸡尾酒排序算法forTBU海运价趋势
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
      if (arr[j].port_of_dest_location_name > arr[j + 1].port_of_dest_location_name) {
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
      if (arr[j - 1].port_of_dest_location_name > arr[j].port_of_dest_location_name) {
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
