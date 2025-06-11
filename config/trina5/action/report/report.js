function logmsg(msg) {
    common.getLogger("**********report.js**********").info(msg);
}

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
  sheet1.setColumnWidth(60, 12*256);//列宽---国内陆运费率选定时间-新
  sheet1.setColumnWidth(61, 12*256);//列宽---国际拖车费率选定时间-新
  sheet1.setColumnWidth(62, 12*256);//列宽---localCharge费率选定时间-新
  sheet1.setColumnWidth(63, 12*256);//列宽---海运费率选定时间-新
  sheet1.setColumnWidth(64, 12*256);//列宽---国际目的段费率选定时间-新

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["运单号", "订单类型", "业务类型", "确认状态", "当前节点", "运单类型", "审批状态", "结算单处理阶段", "执行BU", "提单号", "OPI.No", "托书号/订舱号", "SO", "PO", "对账单号", "销售区域", "项目代码", "项目名称", "客户", "终端客户", "成本中心", "计划总功率", "报价形式", "wms是否出库", "出库功率", "运费总额", "币种", "要求提货时间", "实际提货时间", "实际到达（进港）时间", "实际签收时间", "POD上传时间", "ETD", "ETA", "起运港", "目的港", "航线", "贸易条款", "线路", "发货点名称", "发货城市", "发货省份", "目的地名称", "目的城市", "目的省份", "车型/箱型", "总毛重", "总托数", "产品族", "片数", "结算公司", "供应商标识", "SLL", "MODE(多式联运)", "运单创建时间", "订单创建工号", "订单创建人", "物流审批时间", "物流审批工号", "物流审批人", "国内陆运费率选定时间", "国际拖车费率选定时间", "localCharge费率选定时间", "海运费率选定时间", "国际目的段费率选定时间"];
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
  var value_title_list = ["shipment_no", "order_type", "business_type", "confirm_status_label", "current_node_label", "shipment_type_label", "audit_status_label", "settlement_stage_label", "execute_bu", "bl_no", "pi_no", "booking_no", "sos", "erp_return_pos", "checkbook_ids", "sales_area", "project_code", "project_name", "customer_name", "terminal_customer", "cost_center", "total_mw", "quotation_form_label", "is_outgoing_label", "total_outbound_power", "cost", "currency", "early_pickup_date", "local_atd", "local_ata", "customer_sign_time", "pod_upload_time", "m_etd", "m_eta", "port_of_source_location_name", "port_of_dest_location_name", "route", "inco_term", "shipment_name", "source_location_name", "source_location_city", "source_location_province", "dest_location_name", "dest_location_city", "dest_location_province", "equipment", "gw", "total_outbound_pallets", "part_nos", "total_outbound_qty", "clearing_company", "full_name", "shipowner", "multimodal_transport_label", "bs_insert_date", "insert_user", "insert_user_name", "log_audit_date", "log_audit_user", "log_audit_user_name", "land_rate_time", "trailer_rate_time", "local_charge_rate_time", "ocean_rate_time", "ocean_dest_rate_time"];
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
      if(k==21 || k==24 || k==25 || k==46 || k==47 || k==49){
          cellStyle = cellStyle3;
      }else{
          cellStyle = cellStyle2;
      }
      rown_cellk.setCellStyle(cellStyle);
      var value = common.isNullOrEmpty(rows[i].get(value_title_list[k])) ? '' : rows[i].get(value_title_list[k]).toString();
      if(k==21 || k==24 || k==25 || k==46 || k==47 || k==49){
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

  var fileName = "SPBUoutPutExcel-"+ nowDateString + '-' + nowDateTime +".xlsx"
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
  sheet1.setColumnWidth(6, 12*256);//列宽---成本中心
  sheet1.setColumnWidth(7, 12*256);//列宽---销售类型
  sheet1.setColumnWidth(8, 12*256);//列宽---销售区域
  sheet1.setColumnWidth(9, 12*256);//列宽---预算号
  sheet1.setColumnWidth(10, 12*256);//列宽---起始地
  sheet1.setColumnWidth(11, 12*256);//列宽---目的地
  sheet1.setColumnWidth(12, 12*256);//列宽---运费总金额
  sheet1.setColumnWidth(13, 12*256);//列宽---运费头币种
  sheet1.setColumnWidth(14, 12*256);//列宽---明细金额
  sheet1.setColumnWidth(15, 12*256);//列宽---基础费用总和
  sheet1.setColumnWidth(16, 12*256);//列宽---额外费用总和
  sheet1.setColumnWidth(17, 12*256);//列宽---补差费用总和
  sheet1.setColumnWidth(18, 12*256);//列宽---异常费用总和
  sheet1.setColumnWidth(19, 12*256);//列宽---运费明细币种
  sheet1.setColumnWidth(20, 12*256);//列宽---出库功率
  sheet1.setColumnWidth(21, 12*256);//列宽---计划总功率
  sheet1.setColumnWidth(22, 12*256);//列宽---贸易条款
  sheet1.setColumnWidth(23, 12*256);//列宽---PI号
  sheet1.setColumnWidth(24, 12*256);//列宽---eflow号
  sheet1.setColumnWidth(25, 12*256);//列宽---订单类型
  sheet1.setColumnWidth(26, 12*256);//列宽---业务类型
  sheet1.setColumnWidth(27, 12*256);//列宽---多式联运
  sheet1.setColumnWidth(28, 12*256);//列宽---货物名称
  sheet1.setColumnWidth(29, 12*256);//列宽---采购审核时间
  sheet1.setColumnWidth(30, 12*256);//列宽---创建用户
  sheet1.setColumnWidth(31, 12*256);//列宽---物流审核人
  sheet1.setColumnWidth(32, 12*256);//列宽---审批意见
  sheet1.setColumnWidth(33, 12*256);//列宽---订单号
  sheet1.setColumnWidth(34, 12*256);//列宽---物流供应商全称
  sheet1.setColumnWidth(35, 12*256);//列宽---车型/箱型
  sheet1.setColumnWidth(36, 12*256);//列宽---运输方式
  sheet1.setColumnWidth(37, 12*256);//列宽---当前节点
  sheet1.setColumnWidth(38, 12*256);//列宽---签收日期
  sheet1.setColumnWidth(39, 12*256);//列宽---POD上传时间
  sheet1.setColumnWidth(40, 12*256);//列宽---要求提货日期

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["运单号", "提单号", "运单类型", "审批状态", "处理阶段", "结算公司", "成本中心", "销售类型", "销售区域", "预算号", "起始地", "目的地", "运费总金额", "运费头币种", "明细总金额", "基础费用总和", "额外费用总和", "补差费用总和", "异常费用总和", "运费明细币种", "出库功率", "计划总功率", "贸易条款", "PI号", "eflow号", "订单类型", "业务类型", "多式联运", "货物名称", "采购审核时间", "创建用户", "物流审核人", "审批意见", "订单号", "物流供应商全称", "车型/箱型", "运输方式", "当前节点", "签收日期", "POD上传时间", "要求提货日期"];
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
  var value_title_list = ["shipment_no", "bl_no", "shipment_type_label", "audit_status_label", "settlement_stage_label", "clearing_company_label", "cost_center_label", "channel", "sales_area", "budget_number_label", "source_location_name", "dest_location_name", "total_actual_cost", "currency_head", "total_cost", "total_base_cost1", "total_extra_cost1", "total_adjustment_cost1", "total_abnormal_cost1", "currency_label", "total_outbound_power", "power", "inco_term", "pi_no", "eflow", "order_type", "business_type", "multimodal_transport_label", "item_goods", "pur_audit_date", "insert_user_label", "log_audit_user_label", "approval_opinion", "order_no", "carrier_full_name", "equipment", "transport_mode_label", "current_node_label", "customer_sign_time", "pod_upload_time", "early_pickup_date"];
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
      if(k==12 || k==14 || k==15 || k==16 || k==17 || k==18 || k==20 || k==21){
          cellStyle = cellStyle3;
      }else{
          cellStyle = cellStyle2;
      }
      rown_cellk.setCellStyle(cellStyle);
      var value = common.isNullOrEmpty(allDataList[i].get(value_title_list[k])) ? '' : allDataList[i].get(value_title_list[k]).toString();
      if(k==12 || k==14 || k==15 || k==16 || k==17 || k==18 || k==20 || k==21){
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:parseFloat(value));
      }else if(k==29 || k==38 || k==39 || k==40){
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

  var fileName = "outPutExcel-"+ nowDateString + '-' + nowDateTime +".xlsx"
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
