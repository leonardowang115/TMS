var OffsetDateTime = Java.type("java.time.OffsetDateTime");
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
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType")
var Font=Java.type("org.apache.poi.ss.usermodel.Font")
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors")
var File = Java.type("java.io.File");
var FileInputStream = Java.type("java.io.FileInputStream");
var InputStream = Java.type("java.io.InputStream");
var FileOutputStream = Java.type("java.io.FileOutputStream");
var OutputStream = Java.type("java.io.OutputStream");
var Color = Java.type("java.awt.Color");
var XSSFWorkbook = Java.type("org.apache.poi.xssf.usermodel.XSSFWorkbook");
var XSSFSheet = Java.type("org.apache.poi.xssf.usermodel.XSSFSheet");
var Workbook = Java.type("org.apache.poi.ss.usermodel.Workbook");
var HSSFClientAnchor = Java.type("org.apache.poi.hssf.usermodel.HSSFClientAnchor");
var XSSFClientAnchor = Java.type("org.apache.poi.xssf.usermodel.XSSFClientAnchor");
var HSSFPatriarch = Java.type("org.apache.poi.hssf.usermodel.HSSFPatriarch");
var HSSFShapeGroup = Java.type("org.apache.poi.hssf.usermodel.HSSFShapeGroup");
var EscherGraphics = Java.type("org.apache.poi.hssf.usermodel.EscherGraphics");
var EscherGraphics2d = Java.type("org.apache.poi.hssf.usermodel.EscherGraphics2d");
var HSSFColor = Java.type("org.apache.poi.hssf.util.HSSFColor");
var CellStyle = Java.type("org.apache.poi.ss.usermodel.CellStyle");
var HSSFSimpleShape = Java.type("org.apache.poi.hssf.usermodel.HSSFSimpleShape");
var HSSFShape = Java.type("org.apache.poi.hssf.usermodel.HSSFShape");
var CellReference = Java.type("org.apache.poi.ss.util.CellReference");
var JRMapArrayDataSource = Java.type("net.sf.jasperreports.engine.data.JRMapArrayDataSource")
var JRXmlLoader = Java.type("net.sf.jasperreports.engine.xml.JRXmlLoader")
var JasperCompileManager = Java.type("net.sf.jasperreports.engine.JasperCompileManager")
var JasperFillManager = Java.type("net.sf.jasperreports.engine.JasperFillManager")
var JRExporterParameter = Java.type("net.sf.jasperreports.engine.JRExporterParameter")
var JRPdfExporter = Java.type("net.sf.jasperreports.engine.export.JRPdfExporter")
var ByteArrayInputStream =Java.type("java.io.ByteArrayInputStream")
var ByteArrayOutputStream=Java.type("java.io.ByteArrayOutputStream")
var Document = Java.type("logwire.web.service.document.Document")
// MiniMultipart类是一个容器类，包含MimeBodyPart类型的对象
var MimeMultipart = Java.type("javax.mail.internet.MimeMultipart")
// 创建一个包含HTML内容的MimeBodyPart
var MimeBodyPart = Java.type("javax.mail.internet.MimeBodyPart")

function logmsg(msg){
  common.getLogger("********audit_op********").info(msg)
}

//物流审核优化--打开panel
actions.logOpenOp = function($, namespace, request, response) {
  var rows = request.body.selectedRows;
  logmsg("=========rows========" + rows);
  var cus_default_sql = "select cus_last_name from tri_gl_user_cus where gl_user_gid = '"+ $.userName +"' and rownum = 1"
  var cus_default = $.queryService.jdbcTemplate.queryForList(cus_default_sql)
  var map = common.hashMap();
  map.put("cus_audit_user_before",cus_default[0].cus_last_name);
  var shipment_gid_str = "'"
  for (var i = 0; i < rows.length; i++) {
    if (i == rows.length - 1) {
      shipment_gid_str = shipment_gid_str + rows[i].shipment_gid
    }else {
      shipment_gid_str = shipment_gid_str + rows[i].shipment_gid + "','"
    }
  }
  shipment_gid_str = shipment_gid_str + "'"
  logmsg("=========shipment_gid_str========" + shipment_gid_str);

  // 1、是否含有查验费，有则需要关务审核，无则检查是否有电放、改单
  var chayan_check_sql = "select 1 from shipment_cost sc where sc.accessorial_code_gid = 'TRINA.查验费' and sc.shipment_gid in ("+ shipment_gid_str +")";
  var chayan_check = $.queryService.jdbcTemplate.queryForList(chayan_check_sql);
  logmsg("=========chayan_check_sql========" + chayan_check_sql);
  logmsg("=========chayan_check========" + chayan_check);
  if (chayan_check.size() > 0) {
    // 有查验费，则跳出
    map.put("cus_check","cus");
  }else {
    // 2、是否含有电放或改单费，有则检查订单收货人
    var dianfang_check_sql = "select 1 from shipment_cost sc left join order_movement om on om.shipment_gid = sc.shipment_gid left join order_release orr on orr.order_release_gid = om.order_release_gid where sc.accessorial_code_gid in ('TRINA.电放费', 'TRINA.改单费') and (orr.attribute14 like '%备货%' or orr.attribute14 like '%TJP%' or orr.attribute14 like '%TAU%' or orr.attribute14 like '%TSW%' or orr.attribute14 like '%TUS%' or orr.attribute14 like '%TSA%' or orr.attribute14 like '%TEDC%' or orr.attribute14 like '%TVN%' or orr.attribute14 like '%TTL%' or orr.attribute14 like '%TIGER%' or orr.attribute14 like '%泰国%' or orr.attribute14 like '%越南%') and sc.shipment_gid in ("+ shipment_gid_str +")";
    var dianfang_check = $.queryService.jdbcTemplate.queryForList(dianfang_check_sql);
    logmsg("=========dianfang_check_sql========" + dianfang_check_sql);
    logmsg("=========dianfang_check========" + dianfang_check);
    if (dianfang_check.size() > 0) {
      map.put("cus_check","cus");
    }
  }

	response.setCode('dataset')
	response.appendCode('raw_event')
	response.appendData({
		'name': 'logOpen',
		'value': map
	})
  logmsg("=========map========" + map);
	response.appendData(common.arrayList({
		'rawEventName': 'logOpen.showDialog',
		'rawEventData': 'data'
	}))
}


//一级财务审批
actions.fin1_audit_op = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  logmsg("============rows============"+rows)
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();

  for(var i=0;i<rows.length;i++){
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark+'\n'+user1+":"+remark
      }else {
        remark = user1+":"+remark
      }
    }else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
	  if(status == 1){
      //2021-04-28 gaoyang 新增校验[成本中心，预算号，明细的ERP类别，会计科目]
      var attribute4 = rows[i].attribute4;
      var budget_id = rows[i].budget_id;
      // var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",rows[i].shipment_gid).findAll();
      // logmsg("============shipment_costQuery============"+shipment_costQuery)
      var shipment_cost_query_sql = "SELECT (select des from tri_basemodel where query_type = 'COST_TYPE_TO_ACCESSORIAL_CODE' and sou1 = replace(sc.accessorial_code_gid,'TRINA.') and sou2 = (select des from tri_basemodel where tri_basemodel.sou1 = '"+ rows[i].attribute4 +"' and tri_basemodel.query_type = 'COST_CENTER_TO_CC_TYPE')) accessorial, (select des from tri_basemodel where query_type = 'COST_TYPE_TO_ERP_TYPE' and sou1 = replace(sc.accessorial_code_gid,'TRINA.') and sou2 = (select des from tri_basemodel where tri_basemodel.sou1 = '"+ rows[i].attribute4 +"' and tri_basemodel.query_type = 'COST_CENTER_TO_CC_TYPE')) erp_type1 FROM shipment_cost sc WHERE ((sc.shipment_gid = '"+ rows[i].shipment_gid +"') AND sc.cost != '0' and sc.cost_type != 'O') AND sc.domain_name IN ('TRINA') ORDER BY sc.shipment_cost_seqno DESC";
      var shipment_costQuery = $.queryService.jdbcTemplate.queryForList(shipment_cost_query_sql);
      // logmsg("============shipment_cost_query_sql============"+shipment_cost_query_sql)
      // logmsg("============shipment_costQuery============"+shipment_costQuery)
      //校验成本中心和预算号
      if (attribute4 == null || attribute4 == '' || attribute4 == undefined) {
        throw "运单：【" + rows[i].shipment_gid + "】成本中心不能为空"
      }
      if (budget_id == null || budget_id == '' || budget_id == undefined) {
        throw "运单：【" + rows[i].shipment_gid + "】预算号不能为空"
      }
      for (var j = 0; j < shipment_costQuery.length; j++) {
        if (shipment_costQuery[j].accessorial == null || shipment_costQuery[j].accessorial == '' || shipment_costQuery[j].accessorial == undefined) {
          throw "运单：【" + rows[i].shipment_gid + "】的明细的会计科目不能为空"
        }
        if (shipment_costQuery[j].erp_type1 == null || shipment_costQuery[j].erp_type1 == '' || shipment_costQuery[j].erp_type1 == undefined) {
          throw "运单：【" + rows[i].shipment_gid + "】的明细的ERP类别不能为空"
        }
      }
      //2021-04-22 gaoyang 一级财务确认，更新下一个处理人字段
		  var clear_company = rows[i].attribute3
		  if (clear_company =='TCZ[N]'){
			  clear_company = "TCZ"
		  }
		  if(clear_company =='TST[N]'){
			  clear_company = "TST"
		  }
      // var check_num_list = $.jdbcTemplate.queryForList("select count(1) num from tri_erp_id where code='" + clear_company + "'")
      var check_num_list = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='" + clear_company + "'")
      //2021-09-29 gaoyang 一级财务确认，更新内部结算公司代码
      var attribute3_inner = rows[i].attribute3_inner;
        var check_num_list_inner = common.arrayList();
      if (attribute3_inner != null && attribute3_inner != undefined && attribute3_inner != '') {
        check_num_list_inner = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='" + attribute3_inner + "'")
			  logmsg("=====check_num_list_inner=====" + check_num_list_inner)
      }
      // if(check_num_list[0].num > 0){
      if(check_num_list.size() > 0){
			  // var erp_id_list = $.jdbcTemplate.queryForList("select id from tri_erp_id where code='"+clear_company+"'")
			  // logmsg("===="+"select id from tri_erp_id where code='"+clear_company+"'"+"=====")
        // var erp_id = erp_id_list[0].id
        var erp_id = check_num_list[0].id
			  logmsg("======="+erp_id+"======")
        if (rows[i].inco_term_gid == 'FOB' && rows[i].attribute_number5 == 1) {
          //如果是FOB陆运业务，则更新shipment_cost的内部结算公司代码
          var update_shipment_cost_sql = "update shipment_cost sc set sc.internal_erpid = (select id from tri_erp_id where code = sc.clearing_company_internal), sc.user_defined4_icon_gid='TRINA.SH_FIN1_APPROVED', sc.user_defined6_icon_gid = 'TRINA.PUR_AUDIT', sc.remark = '"+ remark +"', sc.fin1_audit_user = '"+ user +"', sc.fin1_audit_date = sysdate - 1/3 where sc.shipment_gid = '"+ shipment_gid +"'"
  			  logmsg("=====update_shipment_cost_sql=====" + update_shipment_cost_sql)
          $.queryService.jdbcTemplate.update(update_shipment_cost_sql)
        }else {
          $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
          .set("remark",remark)
          .set("fin1_audit_user",user)
          .set("fin1_audit_date",nowdate)
          .update()
        }
        if (check_num_list_inner.size() > 0) {
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
          .set("remark",remark)
          .set("fin1_audit_user",user)
          .set("fin1_audit_date",nowdate)
          .set("attribute_number9",erp_id)
          .set("attribute3_inner_erpid",check_num_list_inner[0].id)
          .update()
        }else {
          $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
          .set("user_defined4_icon_gid", "TRINA.SH_FIN1_APPROVED")
          .set("user_defined6_icon_gid", "TRINA.PUR_AUDIT")
          .set("remark",remark)
          .set("fin1_audit_user",user)
          .set("fin1_audit_date",nowdate)
          .set("attribute_number9",erp_id)
          .update()
        }
		  }else{
			  throw("结算公司"+clear_company+"找不到对应的ERP ID ，请联系IT人员")
		  }
	  }else{
      //2021-04-22 gaoyang 一级财务驳回，更新下一个处理人字段 备注不能为空
      if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
        throw '驳回时，请填写备注'
      }
      if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
        throw '驳回时，请选择驳回对象'
      }
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
      .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_REJECT")
      .set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin1_audit_user",user).set("fin1_audit_date",nowdate).update()

    }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 一级财务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,rows,aux.reject,"财务");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}


function rejectSendEmail($,rows,reject,examine) {//被驳回数据，驳回阶段，当前处理阶段
  var rejectUser = rejectUsers(reject)
  //驳回时，对结算单根据被驳回人分组，并发送提醒邮件
  //1、分组
  var group_by_rejected = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    if (!group_by_rejected[rows[j].get(rejectUser)]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_rejected[rows[j].get(rejectUser)] = list;
    }else {
      group_by_rejected[rows[j].get(rejectUser)].add(rows[j])
    }
  }
  logmsg("=========group_by_rejected=========" + group_by_rejected);
  var msg = '';
  //2、遍历group_by_rejected分别给被驳回人发送邮件;
  for (var key in group_by_rejected) {
    //2.1遍历，获取运单号
    logmsg("=========key=========" + key);
    var list1 = group_by_rejected.get(key)
    var title="结算单审核"+ examine +"驳回提醒";
    var content = "您好！\n\t        您有以下结算单在审核中，被"+ examine +"驳回，请及时处理：\n\t http://otm.trinasolar.com/ \n\t"
    for (var k = 0; k < list1.length; k++) {
      content = content + "            " + list1[k].shipment_xid + "\n\t"
    }
    content = content + "谢谢！"
    logmsg("=========content=========" + content);
    //2.2获取承运商邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    var emailListSql = "";
    if (reject == 'TRINA.SER_AUDIT') {
      emailListSql = "select * from location where location_xid = '"+ key +"'"
    }else {
      emailListSql = "select * from CONTACT where (contact_xid = 'TRINA-"+ key +"' or contact_xid = '"+ key +"' or contact_gid = '"+ key +"') and email_address is not null";
    }
    logmsg("=========emailListSql=========" + emailListSql);
    var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      if (reject == 'TRINA.SER_AUDIT') {
        emailList.add(emailListSqlList[l].attribute4);
      }else {
        emailList.add(emailListSqlList[l].email_address);
      }
    }
    // emailList.add("ian.gao@greaconsulting.com");//gaoyang测试账号
    logmsg("=========emailList=========" + emailList);
    //2.3其他-抄送列表、附件列表
    var emailCopyList = common.arrayList();//抄送邮箱列表
    var filesList = common.arrayList();//附件列表
    var file_return = common.ducExcelReturnCode($,list1);//生成excel文件
    // logger.info("===============file_return============" + file_return);
    var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
    var code1 = $.documentService.save(document)
    // logger.info("===============code1============" + code1);
    filesList.add(code1);
    var code = "examineEmailMassage";//邮件配置code
    common.sendRejectShipmentMail(title, content, emailList, emailCopyList, filesList, code);
    if (emailListSqlList.size() <= 0) {
      if (msg == '') {
        msg = msg + key
      }else {
        msg = msg + ',' + key
      }
    }
  }
  return msg
}

function rejectUsers(reject) {
  if (reject == 'TRINA.CUS_AUDIT') {//关务
    return 'cus_audit_user'
  }else if (reject == 'TRINA.DOC_AUDIT') {//单证
    return 'doc_audit_user'
  }else if (reject == 'TRINA.FIN1_AUDIT') {//一级财务
    return 'fin1_audit_user'
  }else if (reject == 'TRINA.FIN_AUDIT') {//二级财务
    return 'fin_audit_user'
  }else if (reject == 'TRINA.LOG_AUDIT') {//物流
    return 'log_audit_user'
  }else if (reject == 'TRINA.PUR_AUDIT') {//采购
    return 'pur_audit_user'
  }else if (reject == 'TRINA.SER_AUDIT') {//承运商
    return 'servprov_gid__location_xid'
  }
}

function hwAutoApproved($,row,shipment_gid,aux,nowdate,user,remark) {
  //1、如果运单有费用为[国内查验费]，则不跳过关务审核，否则跳过
  // var shipment_costQuery = $.queryService.select("shipment_costQuery").eq("shipment_gid",shipment_gid).findAll();
  var shipment_costQuerysql = "select replace(sc.accessorial_code_gid, 'TRINA.') as accessorial_code_gid__accessorial_code_xid from shipment_cost sc where sc.shipment_gid = '"+ shipment_gid +"'";
  var shipment_costQuery = $.queryService.jdbcTemplate.queryForList(shipment_costQuerysql);

  var cus = true;
  var doc = true;
  for (var j = 0; j < shipment_costQuery.length; j++) {
    if (shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '查验费' || shipment_costQuery[j].accessorial_code_gid__accessorial_code_xid == '国内查验费') {
      cus = false;
      break;
    }
  }
  if (cus) {
    //2、如果运输计划的费项含改单/电放时需要审核,否则自动通过
    for (var k = 0; k < shipment_costQuery.length; k++) {
      if (shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '改单费' || shipment_costQuery[k].accessorial_code_gid__accessorial_code_xid == '电放费') {
        if (row.orr__attribute14.toString().match("备货") != null || row.orr__attribute14.toString().match("TJP") != null || row.orr__attribute14.toString().match("TAU") != null || row.orr__attribute14.toString().match("TSW") != null || row.orr__attribute14.toString().match("TUS") != null || row.orr__attribute14.toString().match("TSA") != null || row.orr__attribute14.toString().match("TEDC") != null || row.orr__attribute14.toString().match("TVN") != null || row.orr__attribute14.toString().match("TTL") != null || row.orr__attribute14.toString().match("TIGER") != null || row.orr__attribute14.toString().match("泰国") != null || row.orr__attribute14.toString().match("越南") != null) {
          // 收货人含这是个字符串的，进入关务审核中，其他的为单证审核
          cus = false;
        }else {
          // 若有改单费/电放费进入单证审核，则判断pi号第一段是否为:TAU/TJP/TMX,是则自动跳过，否则需要审核
          var pi_check = row.attribute2.toString().split("-")[0];
          logmsg("=========attribute2=========" + row.attribute2)
          logmsg("=========shipment_gid=========" + shipment_gid)
          logmsg("=========pi_check=========" + pi_check)
          if (pi_check != "TAU" && pi_check != "TJP" && pi_check != "TMX") {
            doc = false;
          }
        }
        break;
      }
    }
    if (!cus) {
      //海外物流通过--处理人关务
      $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
      .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
      .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
      .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
      return '关务'
    }else {
      if (doc) {
        //单证通过、处理人-一级财务
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_DOC_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).set("doc_audit_user","TRINA.ADMIN").set("doc_audit_date",nowdate).update()
        return '一级财务'
      }else {
        //仅关务通过-处理人单证
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_CUS_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.DOC_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).set("cus_audit_user","TRINA.ADMIN").set("cus_audit_date",nowdate).update()
        return '单证'
      }
    }
  }else {
    //海外物流通过--处理人关务
    $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
    .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
    .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
    $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
    .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
    .set("user_defined6_icon_gid", "TRINA.CUS_AUDIT").set("remark",remark).set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
    return '关务'
  }
}
//承运商审批
actions.ser_audit_op = function($,namespace,request,response){
  var queryName = namespace;
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var user = $.userName;
  var flag = aux.flag;
  logmsg("=========aux=========" + aux);
  var user = $.userName;
  var nowdate = $.now();
  var maillist = common.arrayList();
  for(var i =0 ;i<rows.length;i++){
    var shipment_gid  = rows[i].shipment_gid
   // 如果没有附加费用，且user_defined3_icon_gid 不为标记，则物流不审核
   // 2021-04-22 gaoyang 国内承运商确认不再跳过物流审核 海外仍跳过

   // var shipment_defined3 = $.queryService.select("shipment").eq("shipment_gid",shipment_gid).findAll()
   // var user_defined3_icon_gid = shipment_defined3[0].user_defined3_icon_gid
   var user_defined3_icon_gid = rows[i].user_defined3_icon_gid

   // var cost_type_n = $.queryService.select("shipment_cost").eq("shipment_gid", shipment_gid).eq("cost_type","A").findAll()
   var cost_type_n_sql = "select count(1) from shipment_cost where shipment_gid = '"+ shipment_gid +"' and cost_type = 'A'";
   var cost_type_n = $.queryService.jdbcTemplate.queryForList(cost_type_n_sql);

   logmsg("--------ddd-----"+cost_type_n.size())
   logmsg("--------user_defined3_icon_gid-----"+user_defined3_icon_gid)
   if (flag == "国内") {
     //2021-04-27 GAOYANG 国内新增校验是否有POD图片，无则承运商不能审核
     if (rows[i].ship_pod_count <= 0 && rows[i].user_defined1_icon_gid != 'TRINA.BS_CANCEL') {
       throw "运单：【" + rows[i].shipment_gid + "】尚未上传POD图片，不能审核！";
     }
     // 2021-06-28 颜琳要求，国内承运商通过，仍需自动通过物流
     if(cost_type_n.size()==0 && user_defined3_icon_gid =='TRINA.BS_NORMAL'){
       $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
       .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
       .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
       .set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
       $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
       .set("user_defined4_icon_gid", "TRINA.SH_LOG_APPROVED")
       .set("user_defined6_icon_gid", "TRINA.FIN1_AUDIT")
       .set("log_audit_user","TRINA.ADMIN").set("log_audit_date",nowdate).update()
     }else {
       //2021-04-22 gaoyang 国内承运商确认不再跳过物流审核，更新下一个处理人字段
       $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
       .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
       .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
       $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
       .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
       .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
       // 2021-06-28 颜琳要求，国内承运商通过，不再发送邮件
       // maillist.add(rows[i])
     }
   }else {
     //2021-04-22 gaoyang 海外承运商确认，跳过物流审核，更新下一个处理人字段，并将物流审核人和审核时间同步承运商确认信息
     var remark = rows[i].remark;
      if(cost_type_n.size()==0 && user_defined3_icon_gid =='TRINA.BS_NORMAL'){
        aux.put("attribute3",rows[i].attribute3);
        hwAutoApproved($,rows[i],shipment_gid,aux,nowdate,user,remark);
      }else {
        // 如果没有附加费用，且user_defined3_icon_gid 不为标记，则物流不审核,否则不跳过
        $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
        $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
        .set("user_defined4_icon_gid", "TRINA.SH_SERV_APPROVED")
        .set("user_defined6_icon_gid", "TRINA.LOG_AUDIT").update()
        // var maillist = common.arrayList();
        maillist.add(rows[i])
        // serApprovedSendMailToLog($,maillist)
      }
   }
  }
  serApprovedSendMailToLog($,maillist)
}

function serApprovedSendMailToLog($,rows){
  logmsg("=========rows=======" + rows)
  logmsg("===========承运商发送邮件============")
  //1、分组
  var group_by_insert_user = common.hashMap();
  for (var j = 0; j < rows.length; j++) {
    if (!group_by_insert_user[rows[j].insert_user]) {
      var list = common.arrayList();
      list.add(rows[j]);
      group_by_insert_user[rows[j].insert_user] = list;
    }else {
      group_by_insert_user[rows[j].insert_user].add(rows[j])
    }
  }
  logmsg("=========group_by_insert_user=========" + group_by_insert_user);
  var msg = '';
  //2、遍历group_by_insert_user分别给创建人发送邮件;
  for (var key in group_by_insert_user) {
    //2.1遍历，获取运单号
    logmsg("=========key=========" + key);
    var list1 = group_by_insert_user.get(key)
    logmsg("=========list1=========" + list1);
    var title="结算单审核物流待审核提醒";
    var content = "您好！您有以下结算单已通过承运商审核，请及时处理(处理地址:http://otm.trinasolar.com/)：\n\t"
    content = content + "<table cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'><tr><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>提单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>订舱/托书号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>运单号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>PI号</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>承运商简称</th><th style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;' bgcolor='#FFFF00'>目的地</th></tr>"
    for (var k = 0; k < list1.length; k++) {
      content = content + "<tr><td style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].attribute1 +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].attribute12 +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].shipment_xid +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].attribute2 +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].servprov_gid__location_xid +"</td><td  style='border:0.5px solid #000000;word-break: keep-all;word-wrap:break-word;white-space: nowrap;'>"+ list1[k].dest_location_gid__location_name +"</td></tr>"
    }
    content = content + "</table>"
    content = content + "谢谢！"
    //2.2获取承运商邮箱列表
    var emailList = common.arrayList();//接收邮箱列表
    var emailListSql = "select * from CONTACT where gl_user_gid = '"+ key +"' and email_address is not null";
    logmsg("=========emailListSql=========" + emailListSql);
    var emailListSqlList = $.queryService.jdbcTemplate.queryForList(emailListSql);
    logmsg("=========emailListSqlList=========" + emailListSqlList);
    for (var l = 0; l < emailListSqlList.length; l++) {
      emailList.add(emailListSqlList[l].email_address);
    }
    logmsg("=========emailList=========" + emailList);
    //2.3其他-抄送列表、附件列表
    var emailCopyList = common.arrayList();//抄送邮箱列表
    var fileName = "物流待审核结算单.xls"
    common.sendEmail($, "mail.trinasolar.com", "天合邮件", "OTM0401@ok#", "tms@trinasolar.com", emailList, "", title, content, list1, fileName);
  }
}

// ERP类型  COST_TYPE_TO_ERP_TYPE   cost.accessorial_code_gid费用类型+成本中心类型(COST_CENTER_TO_CC_TYPE 的源字段1) == erp类型
// 会计科目 COST_TYPE_TO_ACCESSORIAL_CODE  费用类型+成本中心类型  == erp 会计科目
// 预算号  COST_CENTER_TO_BUDGET_NO    ATTRIBUTE4成本中心  == erp预算号
//
// 1、结算管理增加显示字段：结算公司ATTRIBUTE3、ATTRIBUTE4成本中心、or.attribute10销售区域、 erp 预算号(根据成本中心maping)、
// cost_type=A and IS_WEIGHTED= N明细附加费总和、cost_type=B and IS_WEIGHTED= N基础费用总和
// 2、page也加
//  item增加 会计科目 和 ERP类型
// 3、结算管理审批二级财务审批 把当前预算号更新到sp.att18,会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type
// 4、补差费用的二级财务审批 会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type
// 5、对账单字段修改
//二级财务审批
actions.fin_audit_op = function($,namespace,request,response){
  // logmsg("-------------------------wmstms_action start");
  var queryName = namespace;
  var actionData = request.body;
  var aux = actionData.aux;
  logmsg("============aux============"+aux)
  var status = aux.status
  if (!status) {
    throw '请选择Confirm'
  }
  var rows =actionData.selectedRows;
  var user = $.userName;
  var sql  = " select label from tri_choice where  value= '"+user+"' and category= 'user_id' "
            logmsg("============sql++++++"+sql)
  var user_num = $.jdbcTemplate.queryForList(sql);
  // var user_num = $.queryService.select("choice").eq("category", "user_id").eq("value", user).findAll()
  if(user_num.size()>0){
    var user1  = user_num[0].label
  }
  else {
    var user1 = user
  }
  var nowdate = $.now();
  for(var i=0;i<rows.length;i++){
    //2021-04-22 gaoyang 二级财务确认，更新下一个处理人字段
    var remark = aux.Remark
    var shipment_gid  = rows[i].shipment_gid
    var erpbudget  = rows[i].budget_id
    // var shipment_remark = $.queryService.select("shipment").eq("shipment_gid", shipment_gid).findAll()
    if(remark != null && remark != ""){
    if(rows[i].remark != null ){
      remark = rows[i].remark+'\n'+user1+":"+remark
    }
    else {
      remark = user1+":"+remark
    }
    }
    else {
      if(rows[i].remark != null && rows[i].remark != ""){
        remark = rows[i].remark
      }
    }
  if(status == 1){
    logmsg("=====erpbudget=="+erpbudget)
    logmsg("=====remark=="+remark)
    $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
    .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED").set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED").set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
    //更新会计科目更新到COST.accessorial_code  ,ERP类型更新到cost.erp_type

    // var shipment_cost_data = $.queryService.select("shipment_costQuery").eq("shipment_gid", shipment_gid).findAll()
    var shipment_cost_data_sql = "SELECT sc.shipment_cost_seqno as shipment_cost_seqno,(select des from tri_basemodel where query_type = 'COST_TYPE_TO_ACCESSORIAL_CODE' and sou1 = replace(sc.accessorial_code_gid,'TRINA.') and sou2 = (select des from tri_basemodel where tri_basemodel.sou1 = '"+ rows[i].attribute4 +"' and tri_basemodel.query_type = 'COST_CENTER_TO_CC_TYPE')) accessorial, (select des from tri_basemodel where query_type = 'COST_TYPE_TO_ERP_TYPE' and sou1 = replace(sc.accessorial_code_gid,'TRINA.') and sou2 = (select des from tri_basemodel where tri_basemodel.sou1 = '"+ rows[i].attribute4 +"' and tri_basemodel.query_type = 'COST_CENTER_TO_CC_TYPE')) erp_type1 FROM shipment_cost sc WHERE ((sc.shipment_gid = '"+ rows[i].shipment_gid +"') AND sc.cost != '0' and sc.cost_type != 'O') AND sc.domain_name IN ('TRINA') ORDER BY sc.shipment_cost_seqno DESC";
    var shipment_cost_data = $.queryService.jdbcTemplate.queryForList(shipment_cost_data_sql);

    if(shipment_cost_data.length>0){
      for(var j=0 ;j<shipment_cost_data.length; j++){
        var shipment_cost_seqno = shipment_cost_data[j].shipment_cost_seqno
     var accessorial = shipment_cost_data[j].accessorial
     var erp_type1 = shipment_cost_data[j].erp_type1
     if(accessorial != null){
       $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
      .set("accessorial_code", accessorial).update()
     }
     if(erp_type1 != null){
          $.queryService.createUpdate("shipment_cost").eq("shipment_cost_seqno", shipment_cost_seqno)
         .set("erp_type",erp_type1).update()
     }
      }
    }
    //把当前预算号更新到sp.att18.//测试案例TRINA.S18041800039
    $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
    .set("user_defined4_icon_gid", "TRINA.SH_FIN_APPROVED")
    .set("user_defined6_icon_gid", "TRINA.SH_FIN_APPROVED")
    .set("remark",remark).set("fin_audit_user",user)
    .set("fin_audit_date",nowdate)
    .update()
    if(erpbudget != null){
      $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
      .set("attribute18",erpbudget)
      .update()
    }
  }else{
    //2021-04-22 gaoyang 二级财务驳回，更新下一个处理人字段 备注不能为空
    if (aux.Remark == null || aux.Remark == '' || aux.Remark == undefined) {
      throw '驳回时，请填写备注'
    }
    if (aux.reject == null || aux.reject == '' || aux.reject == undefined) {
      throw '驳回时，请选择驳回对象'
    }
    $.queryService.createUpdate("shipment_cost").eq("shipment_gid", shipment_gid)
    .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()
    $.queryService.createUpdate("shipment").eq("shipment_gid", shipment_gid)
    .set("user_defined4_icon_gid", "TRINA.SH_REJECT").set("user_defined6_icon_gid", aux.reject).set("remark",remark).set("fin_audit_user",user).set("fin_audit_date",nowdate).update()

  }
  }
  var msg = ''
  if (status != 1 || status == 0) {
    //2021-05-08 gaoyang 二级财务驳回时发送邮件通知给被驳回人
    msg = rejectSendEmail($,rows,aux.reject,"财务");
  }
  if (msg != '') {
    response.message = "账号：[" + msg + "]未维护邮箱信息，无法发送驳回提醒邮件"
  }else {
    response.message = "操作成功"
  }
}
