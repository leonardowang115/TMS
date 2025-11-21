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
var ByteArrayOutputStream=Java.type("java.io.ByteArrayOutputStream");
var Document = Java.type("logwire.web.service.document.Document");

/**
* 欧洲订单发放同时，推送邮件信息；
* 订单信息row;一个订单对应一封邮件，系统不会合并到一个邮件里
* @auth hss
*/
/**
* row                     订单数据
* ownerEmail              owner邮箱
* workMap                 欧洲邮箱工作组
* isCancel                是否取消邮件
* appointEmailList        指定收件人
* appointEmailFiles       指定邮件附件
* isCommit                是否提交操作
* isOutboundRma           是否RMA出库邮件
* commitComments          提交的备注信息
*/
common.eu_order_send_email = function ($, row, ownerEmail, workMap, isCancel, appointEmailList, appointEmailFiles, isCommit, isOutboundRma, commitComments) {
  var returnMap = common.hashMap();
  var emailList = common.arrayList();
  var emailCopyList = common.arrayList();
 	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  logger.info("======otmHost=====" + otmHost);
  var user_name = $.userName;
  var userData = $.queryService.select("user").eq("user_gid", user_name).findAll();
   var emailFlag ="";
   var returnFlag = 'S';
   var errorMessag = "";
    try{
        /*出仓、销售并分销
         *港口直发、销售并分销
         *港口直发、销售并直销;
         *注意：三种发送条件，邮件主题、正文内容、邮件附件保持一致，只是收件人不一样;
         */
      var title=row.channel+"-EU"
      if (row.lane_type == 'direct') {
        title = title + ' Direct to site delivery'
      }else if (row.lane_type == 'Outbound') {
        if (row.release_count == 0) {
          title = title + ' warehouse goods release'
        }else {
          title = title + ' warehouse goods partial release'
        }
      }
      title = title +":"+row.customer_name+"--"+ row.customer_pi_real+"--"+ row.inco_term+"--"+(row.release_count == 0 ? 'OK' : row.release_count);
      if (isCancel == 'Y') {
        title = '[CANCEL]' + title;
      }else if (isCancel == 'N') {
        title = '[UPDATE]' + title;
      }else {
        title = '[NEW]' + title;
      }
      if (otmHost.indexOf('otms.trinasolar')<0) {
        title = "【测试】" + title;
      }
      var acSet = row.customer_pi_real.toString().split('-')[0]

      //具体内容
      var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
        content += "<h4>Operator : "+ (userData.length > 0 ? userData[0].common_name : (lin.is_delete == '2' ? "color:red;" : "")) +"</h4>"
        content += "<h4>Operator email : "+ (userData.length > 0 ? userData[0].email : (lin.is_delete == '2' ? "color:red;" : "")) +"</h4>"
         content += "<h4>Hi,</h4>"
         if (isCancel == 'Y') {
           content += "<h4 style='color: red'>WE WILL CANCEL THE BELOW GOODS</h4>"
           content += "<h4 style='color: red'>HISTORAL MESSAGE:</h4>"
         }
         content += "<h4>It’s the "+(row.release_count == 0 ? 'OK' : row.release_count)+" to release goods to --"+row.customer_name+"----PI:"+row.customer_pi_real+"----with "+row.inco_term+"----"+ (row.release_count == 0 ? 'OK' : row.release_count) +"</h4>";
         content += "<h4>The Commercial Invoice and Packing List are attached. Please check the information, thanks.：</h4>";

         // logger.info("======commitComments=====" + commitComments);
         // logger.info("======!common.isNullOrEmpty(commitComments)=====" + !common.isNullOrEmpty(commitComments));
         // if (!common.isNullOrEmpty(commitComments)) {
         //   content += "<h4 style='color: red'>"+ commitComments +"</h4>"
         // }
         if (common.isNullOrEmpty(commitComments)) {
           commitComments = common.isNullOrEmpty(row.comments) ? null : row.comments;
         }
         if (!common.isNullOrEmpty(commitComments)) {
           content += "<h4 style='color: red'>"+ commitComments +"</h4>"
         }
         //表单数据，获取订单明细行数据：
         var orderLineList = $.queryService.select("in_order_line").eq("order_id",row.id).orderBy("order_line_no", "ASC").findAll();
         if (isCommit) {
           var orderLineDeleteList = $.queryService.select("in_order_line_delete").eq("order_id",row.id).orderBy("order_line_no", "ASC").findAll();
           if (orderLineDeleteList.length > 0) {
             orderLineList.addAll(orderLineDeleteList);
           }
         }
         content = content + "<table border-collapse='collapse' cellspacing='0' cellpadding='0' border='1px' solid #000000 style='border-collapse:collapse'>"+
         "<tr style='background:#fff;border-bottom:solid 1px #000000'>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>orderNO</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Channel</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Date</th>"+
            // "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' >HQ</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Agent</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Owner</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Stock</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Inter-Company PO</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Release Batch</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Batch</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Type</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Power</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>QTY</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Watts</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Location</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Customer</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Customer PI</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Terms</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TSW SO</th>"+
            // "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' >Delivery Line Number</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TAX code</th>"+
            "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Number of Releases</th>"
            if (acSet == 'TGM') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TGM SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TGM PO</th>"
            }else if (acSet == 'TIL') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TIL SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TIL PO</th>"
            }else if (acSet == 'TLB') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TLB SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TLB PO</th>"
            }else if (acSet == 'TSP') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TSP SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TSP PO</th>"
            }else if (acSet == 'TUK') {
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TUK SO</th>"
              content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>TUK PO</th>"
            }
            content = content + "<th style='border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;' bgcolor='#00BFFF'>Comments</th>";
            content = content + "</tr>";
         //循环拼接数据
         orderLineList.forEach(function (lin) {
             var datas = common.isNullOrEmpty(lin.request_release_date) ? '' : common.formatDateTime(lin.request_release_date, "yyyy/MM/dd")
              var interCompanyPo =lin.inter_company_po==null?"":lin.inter_company_po;
              var power=lin.power==null?"":lin.power;
              var lot_no=lin.lot_no==null?"":lin.lot_no;
              var agent_name = row.agent_name==null?"":(row.agent_name.toString().indexOf('HIH')>=0?"HIH":row.agent_name);
              var qty=lin.qty==null?"":lin.qty;
              var watts=lin.watts==null?"":lin.watts;
              var location=lin.location==null?"":lin.location;
              var customerName = row.customer_name==null?"":row.customer_name;
              var customerPiNo =lin.customer_pi_no==null?"":lin.customer_pi_no;
              var soNo = lin.so_no==null?"":lin.so_no;
              var soTax=lin.so_tax==null?"": lin.so_tax;
              var comments=lin.comments==null?"": lin.comments;
              var is_delete_remark=lin.is_delete_remark==null?"": lin.is_delete_remark;
            content = content + "<tr style='background:#fff;border-bottom:solid 1px #000000'>"
            // "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ lin.order_no +"</td>"+

            if (otmHost.indexOf('otms.trinasolar')<0) {
              content = content + "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'><a href='https://otmuat.trinasolar.com/#/l/in_order_search?orderNo="+ row.order_no +"'>"+ lin.order_no +"</a></td>"
            }else {
              content = content + "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'><a href='https://otms.trinasolar.com/#/l/in_order_search?orderNo="+ row.order_no +"'>"+ lin.order_no +"</a></td>"
            }
            content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.channel +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ datas +"</td>"+
            // "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ "" +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ agent_name +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.owner +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.wms_stock  +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ interCompanyPo +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000';white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(lin.releases_batch) ? '' : lin.releases_batch)  +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ lot_no+"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ lin.product +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ power +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ qty +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ watts +"</td>"+
            "<td style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ location +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ customerName+"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ customerPiNo +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ row.inco_term +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ soNo +"</td>"+
            // "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ "" +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ soTax +"</td>"+
            "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (row.release_count == 0 ? 'OK' : row.release_count)+"</td>"
            if (acSet == 'TGM' || acSet == 'TIL' || acSet == 'TLB' || acSet == 'TSP' || acSet == 'TUK') {
              content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(lin.terminal_so) ? '' : lin.terminal_so) +"</td>"
              content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000;white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(lin.terminal_po) ? '' : lin.terminal_po) +"</td>"
            }
            content = content + "<td  style='text-align: center; vertical-align: middle;border:0.5px solid #000000';white-space: nowrap;padding: 2px;font-size: 14px;"+ ((lin.is_delete == '1' || isCancel == 'Y') ? "text-decoration: line-through;color:red;" : (lin.is_delete == '2' ? "color:red;" : "")) +"'>"+ (common.isNullOrEmpty(is_delete_remark) ? comments : is_delete_remark)  +"</td>"
            content = content + "</tr>";

         });
         content = content + "</table>"
         content = content + "</body></html>"
         //附件内容TODO
         //查询附件明细
         var docs = common.arrayList();
         if (!common.isNullOrEmpty(appointEmailFiles) && appointEmailFiles.length > 0) {
           docs = appointEmailFiles;
         }else {
           var orderAttList = $.queryService.select("in_order_attachment").eq("order_id",row.id).findAll();
           if (orderAttList.length > 0) {
             for (var i = 0; i < orderAttList.length; i++) {
               var aux = orderAttList[i]
               logger.info("aux.attachment===="+aux.attachment)
               var pairs = aux.attachment.split('|'); // 按照'|'拆分
               logger.info("pairs===="+pairs)
               pairs.forEach(function(img) {
                 var image = img.split('='); // 按照'='拆分
                 docs.add(image[1]);//logwire文件code集合
               });
             }
           }
         }

          //1、固定1: 欧洲物流组全体
          //2、固定2: Wang_YanJiao TS/SA(王艳姣) <yanjiao.wang@trinasolar.com>; Huang_YaLu TS(黄雅璐) yalu.huang@trinasolar.com;
          logger.info("workMap====" + workMap)
          if(!common.isNullOrEmpty(workMap.get("LOGISTICS_TEAM"))) {
            //查询工作组邮箱-欧洲物流组
            if (row.lane_type == 'direct') {
              emailList.addAll(workMap.get("LOGISTICS_TEAM"));
            }else {
              emailCopyList.addAll(workMap.get("LOGISTICS_TEAM"));
            }
          }
          if(!common.isNullOrEmpty(workMap.get("CHN_RELEASE_TEAM"))) {
               //查询工作组邮箱-总部放货组
                emailCopyList.addAll(workMap.get("CHN_RELEASE_TEAM"));
          }
          //3、所有业务取TSW Owner的值对应用户邮箱；其他情况不用取；
          if(!common.isNullOrEmpty(ownerEmail)) {
            emailList.add(ownerEmail);
          }
          //如果是直营的，需要加上：全体欧洲直销运营组
          if(row.channel=="UTILITY" && !common.isNullOrEmpty(workMap.get("UTILITY_TEAM"))) {
             emailCopyList.addAll(workMap.get("UTILITY_TEAM"));
          }
          //如果是直营的，需要加上：国内直销运营组
          if(row.channel=="UTILITY" && !common.isNullOrEmpty(workMap.get("UTILITY_CHN_RELEASE_TEAM"))) {
             emailCopyList.addAll(workMap.get("UTILITY_CHN_RELEASE_TEAM"));
          }
          //如果是分销的，需要加上：国内分销运营组
          if(row.channel=="DISTRIBUTION" && !common.isNullOrEmpty(workMap.get("DISTRIBUTION_CHN_RELEASE_TEAM"))) {
             emailCopyList.addAll(workMap.get("DISTRIBUTION_CHN_RELEASE_TEAM"));
          }
          //4、信控财务: 截取订单表头PI值,第一个“”-“”前面的内容
          var result="";
          if(!common.isNullOrEmpty(row.customer_pi_real)) {
             result = row.customer_pi_real.split('-')[0];
          }
          if (!common.isNullOrEmpty(workMap.get(result))) {
            emailCopyList.addAll(workMap.get(result));
          }
          // if(result=="TSW" && !common.isNullOrEmpty((workMap.get("TSW"))){
          //    emailCopyList.addAll(workMap.get("TSW"));
          // }else if(result=="TSP" && !common.isNullOrEmpty((workMap.get("TSP"))){
          //    emailCopyList.addAll(workMap.get("TSP"));
          // }else if(result=="TLB" && !common.isNullOrEmpty((workMap.get("TLB"))){
          //    emailCopyList.addAll(workMap.get("TLB"));
          // }else if(result=="TIL" && !common.isNullOrEmpty((workMap.get("TIL"))){
          //    emailCopyList.addAll(workMap.get("TIL"));
          // }

          logger.info("appointEmailList====" + appointEmailList)
          if (common.isNullOrEmpty(appointEmailList)) {
            logger.info("==========111===========")
            //承运商邮箱
            if (row.lane_type == 'Inbound' && row.agent_name == 'EASYSENT') {
              emailList.add("inbound@sunbirdlogistics.com");
            }else if (row.lane_type == 'Outbound' && row.agent_name == 'EASYSENT') {
              emailList.add("ops@sunbirdlogistics.com");
            }else {
              if (!common.isNullOrEmpty(row.agent_id)) {
                var agent_users = $.queryService.select("user").eq("carrier", row.agent_id).findAll(); // 查询数据
                logger.info("=======agent_users.length=====" + agent_users.length)
                agent_users.forEach(function (agent_user) {
                  if (agent_user.email) {
                    emailList.add(agent_user.email);// 添加收件人邮箱
                  }
                });
              }
            }
          }

          logger.info("emailList====" + emailList)
          logger.info("emailCopyList====" + emailCopyList)
          if (!common.isNullOrEmpty(appointEmailList) && appointEmailList.length > 0 && appointEmailList != 'Y') {
            emailList = appointEmailList;
            emailCopyList.clear()
          }
          //如果没有联系发送失败
          if(emailList.size()==0){
              return '0';
          }

          if (otmHost.indexOf('otms.trinasolar')<0) {
            emailList.clear()
            emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
            emailCopyList.clear()
            emailCopyList.add("zhijian.wang@trinasolar.com");//gaoyang测试账号
          }
      logger.info("emailList=========="+emailList.size());
      //每个订单发送一次
      messageEmailService.send(title, content, emailList, emailCopyList, docs, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        if (isCancel == 'Y') {
          emailFlag="0"
        }else {
          emailFlag="1"
        }
      }catch(e){
        if (isCancel == 'Y') {
          emailFlag="1"
        }else {
          emailFlag="0"
        }
        returnFlag = 'F';
        errorMessag = e;
        logger.info("邮件发送失败===:"+e.toString());
      }
      returnMap.put("emailFlag", emailFlag);
      returnMap.put("returnFlag", returnFlag);
      returnMap.put("errorMessag", errorMessag);
    return  returnMap;
}


actions.eu_order_send_email_ac = function ($, namespace, request, response) {
   var actionData = request.body;
   var rows = actionData.selectedRows;
     //=======查询用户信息、邮箱=======
     var userMap = common.hashMap();
     var usetList = $.queryService.select("user").findAll()
     usetList.forEach(function(usr){
        userMap.put(usr.common_name,usr.email);
     })
     //====查询所有邮箱组信息=======
     var workMap= common.hashMap();
     var emailGroup = $.queryService.select("eu_email_group").findAll();
     emailGroup.forEach(function(gp){
       var list = common.arrayList();
       if (workMap[gp.work_group]) {
         list = workMap[gp.work_group];
       }
       if (!common.isNullOrEmpty(gp.email)) {
         var gpEmailList = gp.email.toString().split(',')
         list.addAll(gpEmailList);
       }
        workMap.put(gp.work_group,list);
     })
    //===循环处理托盘信息====
    var successNoList = common.arrayList();
    var failNoList = common.arrayList();
    rows.forEach(function(row){
      var returnMap = common.hashMap();
      var emailFlag = '0';
      var emailD = userMap.get(row.owner);//获取邮箱
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }
      if(row.lane_type=="Outbound" && row.business_type=="Sales"){
         //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
         returnMap =  common.eu_order_send_email($, row, emailD, workMap, null, null, null, null, null, null);//调用发送邮件公共方法
         emailFlag = returnMap.emailFlag
      }else if(row.lane_type=="direct" && row.business_type=="Sales"){
         //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
         //渠道为分销、直销--hss 20250401
         if( row.channel=="DISTRIBUTION" || row.channel=="UTILITY"){
            returnMap = common.eu_order_send_email($, row, emailD, workMap, null, null, null, null, null, null);
            emailFlag = returnMap.emailFlag
         }
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", row.id).update();

      if (returnMap.returnFlag == 'S') {
        successNoList.add(row.order_no)
      }else {
        failNoList.add(row.order_no)
      }
    })
   //返回信息
   response.code = "none";
   if (successNoList.length > 0 && failNoList.length <= 0) {
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
   }else if (successNoList.length > 0 && failNoList.length > 0) {
     response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
   }else {
     response.message = '订单'+ failNoList +'发送邮件失败';
   }
}


actions.eu_order_send_cancel_email_ac = function ($, namespace, request, response) {
   var actionData = request.body;
   var rows = actionData.selectedRows;
     //=======查询用户信息、邮箱=======
     var userMap = common.hashMap();
     var usetList = $.queryService.select("user").findAll()
     usetList.forEach(function(usr){
        userMap.put(usr.common_name,usr.email);
     })
     //====查询所有邮箱组信息=======
     var workMap= common.hashMap();
     var emailGroup = $.queryService.select("eu_email_group").findAll();
     emailGroup.forEach(function(gp){
       var list = common.arrayList();
       if (workMap[gp.work_group]) {
         list = workMap[gp.work_group];
       }
       if (!common.isNullOrEmpty(gp.email)) {
         var gpEmailList = gp.email.toString().split(',')
         list.addAll(gpEmailList);
       }
        workMap.put(gp.work_group,list);
     })
   var successNoList = common.arrayList();
   var failNoList = common.arrayList();
    rows.forEach(function(row){
      var returnMap = common.hashMap();
      var emailFlag = '1';
      var emailD = userMap.get(row.owner);//获取邮箱
      if(common.isNullOrEmpty(emailD) && row.lane_type != 'Inbound'){
        throw "Owner["+ row.owner +"]对应邮箱不存在!";
      }
      if(row.lane_type=="Outbound" && row.business_type=="Sales"){
         //当订单对应TSW Owner的值对应用户邮箱不为空,则提示"Owner对应邮箱不存在,发放失败!"
         returnMap =  common.eu_order_send_email($, row, emailD, workMap, 'Y', null, null, null, null, null);//调用发送邮件公共方法
         emailFlag = returnMap.emailFlag

      }else if(row.lane_type=="direct" && row.business_type=="Sales"){
         //港口直发的分销的订单（运输段为港口直发，业务类型为销售）
         //渠道为分销、直销--hss 20250401
         if( row.channel=="DISTRIBUTION" || row.channel=="UTILITY"){
            returnMap = common.eu_order_send_email($, row, emailD, workMap, 'Y', null, null, null, null, null);
            emailFlag = returnMap.emailFlag
         }
      }
      $.queryService.createUpdate("in_order").set("email_flag", emailFlag).eq("id", row.id).update();

      if (returnMap.returnFlag == 'S') {
        successNoList.add(row.order_no)
      }else {
        failNoList.add(row.order_no)
      }
    })
   //返回信息
   response.code = "none";
   if (successNoList.length > 0 && failNoList.length <= 0) {
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
   }else if (successNoList.length > 0 && failNoList.length > 0) {
     response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
   }else {
     response.message = '订单'+ failNoList +'发送邮件失败';
   }
}


actions.notifiedLogistics = function ($, namespace, request, response) {
  var actionData = request.body;
  var rows = actionData.selectedRows;

  //=======查询用户信息、邮箱=======
  var userMap = common.hashMap();
  var usetList = $.queryService.select("user").findAll()
  usetList.forEach(function(usr){
     userMap.put(usr.common_name,usr.email);
  })
  //====查询所有邮箱组信息=======
  var workMap= common.hashMap();
  var emailGroup = $.queryService.select("eu_email_group").findAll();
  emailGroup.forEach(function(gp){
    var list = common.arrayList();
    if (workMap[gp.work_group]) {
      list = workMap[gp.work_group];
    }
    if (!common.isNullOrEmpty(gp.email)) {
      var gpEmailList = gp.email.toString().split(',')
      list.addAll(gpEmailList);
    }
     workMap.put(gp.work_group,list);
  })

  rows.forEach(function(row){
    var emailD = userMap.get(row.owner);//获取邮箱
    if(common.isNullOrEmpty(emailD)){
      throw "Owner["+ row.owner +"]对应邮箱不存在!";
    }
  })

  var successNoList = common.arrayList();
  var failNoList = common.arrayList();
  rows.forEach(function(row){
    var returnMap = common.hashMap();
    var notice_log_status = '0';
    var emailD = userMap.get(row.owner);//获取邮箱
    returnMap = common.eu_order_send_email($, row, emailD, workMap, null, 'Y', null, null, null, null);
    notice_log_status = returnMap.emailFlag
    if (notice_log_status == '1') {
      $.queryService.createUpdate("in_order").set("status", "NoticedLog").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }else {
      $.queryService.createUpdate("in_order").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }

    if (returnMap.returnFlag == 'S') {
      successNoList.add(row.order_no)
    }else {
      failNoList.add(row.order_no)
    }
  })
  //返回信息
  response.code = "none";
  if (successNoList.length > 0 && failNoList.length <= 0) {
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  }else if (successNoList.length > 0 && failNoList.length > 0) {
    response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
  }else {
    response.message = '订单'+ failNoList +'发送邮件失败';
  }
}


actions.notifiedLogisticsCancel = function ($, namespace, request, response) {
  var actionData = request.body;
  var rows = actionData.selectedRows;

  //=======查询用户信息、邮箱=======
  var userMap = common.hashMap();
  var usetList = $.queryService.select("user").findAll()
  usetList.forEach(function(usr){
     userMap.put(usr.common_name,usr.email);
  })
  //====查询所有邮箱组信息=======
  var workMap= common.hashMap();
  var emailGroup = $.queryService.select("eu_email_group").findAll();
  emailGroup.forEach(function(gp){
    var list = common.arrayList();
    if (workMap[gp.work_group]) {
      list = workMap[gp.work_group];
    }
    if (!common.isNullOrEmpty(gp.email)) {
      var gpEmailList = gp.email.toString().split(',')
      list.addAll(gpEmailList);
    }
     workMap.put(gp.work_group,list);
  })

  rows.forEach(function(row){
    var emailD = userMap.get(row.owner);//获取邮箱
    if(common.isNullOrEmpty(emailD)){
      throw "Owner["+ row.owner +"]对应邮箱不存在!";
    }
  })

  var successNoList = common.arrayList();
  var failNoList = common.arrayList();
  rows.forEach(function(row){
    var returnMap = common.hashMap();
    var notice_log_status = '1';
    var emailD = userMap.get(row.owner);//获取邮箱
    returnMap = common.eu_order_send_email($, row, emailD, workMap, 'Y', 'Y', null, null, null, null);
    notice_log_status = returnMap.emailFlag
    if (notice_log_status == '0') {
      $.queryService.createUpdate("in_order").set("status", "CancelNoticedLog").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }else {
      $.queryService.createUpdate("in_order").set("notice_log_status", notice_log_status).eq("id", row.id).update();
    }

    if (returnMap.returnFlag == 'S') {
      successNoList.add(row.order_no)
    }else {
      failNoList.add(row.order_no)
    }
  })
  //返回信息
  response.code = "none";
  if (successNoList.length > 0 && failNoList.length <= 0) {
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  }else if (successNoList.length > 0 && failNoList.length > 0) {
    response.message = '操作成功，其中订单'+ failNoList +'发送邮件失败';
  }else {
    response.message = '订单'+ failNoList +'发送邮件失败';
  }
}


//入库订单邮件
common.eu_inbound_order_send_email = function ($, row, isCancel, commitComments) {
  var returnMap = common.hashMap();
  var emailList = common.arrayList();
  var emailCopyList = common.arrayList();
  var docs = common.arrayList();
 	var otmHost = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080");
  logger.info("======otmHost=====" + otmHost);
  var user_name = $.userName;
  var userData = $.queryService.select("user").eq("user_gid", user_name).findAll();
   var emailFlag ="";
   var returnFlag = 'S';
   var errorMessag = "";
    try{
      //1、获取当前日期
      var nowDateObject = new Date();
      var nowDay = nowDateObject.getFullYear().toString()+common.PrefixInteger((nowDateObject.getMonth()+1), 2).toString()+common.PrefixInteger(nowDateObject.getDate(), 2).toString();
      logger.info("======nowDay=====" + nowDay);
      //2、查询数据
      var selectSql = "select * from (select io.discharge_port_name, iol.booking_no, iol.bl_no, iol.lot_no, iol.customer_pi_no as gpino, iol.product, iol.power, iol.qty, io.customer_name, '' as partno, (iol.qty * iol.power) as tmw, iol.container_no, iol.seal_no, iol.pallets, iol.weight, iol.volumn, iol.equipment, io.channel, io.agent_name, max(bs.m_vsl_voy) as m_vsl_voy, max(bs.m_eta+1/3) as m_eta, max(bs.m_etd+1/3) as m_etd, max(rate.remark) as dmdt from tri_in_order_line iol left join tri_in_order io on io.id = iol.order_id left join tri_tm_shipment bs on bs.bl_no = iol.bl_no and bs.shipment_type in ('3', '5', '6', '7') left join tri_tm_basic_rate rate on rate.id = bs.ocean_rate_id where io.order_no = '"+ row.order_no +"' group by io.discharge_port_name, iol.booking_no, iol.bl_no, iol.lot_no, iol.customer_pi_no, iol.product, iol.power, iol.qty, io.customer_name, iol.container_no, iol.seal_no, iol.pallets, iol.weight, iol.volumn, iol.equipment, io.channel, io.agent_name) order by gpino"
      logger.info("======selectSql=====" + selectSql);
      var selectDataList = $.queryService.jdbcTemplate.queryForList(selectSql);
      if (selectDataList.length <= 0) {
        throw '未找到对应数据['+ row.order_no +']';
      }
      var m_vsl_voy = selectDataList[0].m_vsl_voy;
      var m_etd = selectDataList[0].m_etd;
      var m_eta = selectDataList[0].m_eta;
      var etdDay = null;
      var etaDay = null;

      if (!common.isNullOrEmpty(m_etd)) {
        var etdDateObject = new Date(m_etd);
        etdDay = common.PrefixInteger((etdDateObject.getMonth()+1), 2).toString()+'.'+common.PrefixInteger(etdDateObject.getDate(), 2).toString();
        logger.info("======etdDay=====" + etdDay);
      }
      if (!common.isNullOrEmpty(m_eta)) {
        var etaDateObject = new Date(m_eta);
        etaDay = common.PrefixInteger((etaDateObject.getMonth()+1), 2).toString()+'.'+common.PrefixInteger(etaDateObject.getDate(), 2).toString();
        logger.info("======etaDay=====" + etaDay);
      }

      //4、构造正文
      //4.1、标题
      var fileName = m_vsl_voy;
      if (!common.isNullOrEmpty(m_etd) && !common.isNullOrEmpty(m_eta)) {
        fileName = fileName + ' ETD'+etdDay + ' ' + 'ETA'+etaDay;
      }
      var title = nowDay + ' ' + fileName;
      if (isCancel == 'Y') {
        title = '[CANCEL]' + title;
      }else if (isCancel == 'N') {
        title = '[UPDATE]' + title;
      }else {
        title = '[NEW]' + title;
      }
      if (otmHost.indexOf('otms.trinasolar')<0) {
        title = "【测试】" + title;
      }

      ////4.2、正文
      var content="<html><META http-equiv='Content-Type' content='text/html; charset=utf-8'><body>"
      content += "<h4>Dear all,</h4>"
      if (isCancel == 'Y') {
        content += "<h4 style='color: red'>WE WILL CANCEL THE BELOW GOODS</h4>"
      }
      if (!common.isNullOrEmpty(commitComments)) {
        content += "<h4 style='color: red'>"+ commitComments +"</h4>"
      }
      content += "<h4>Please see attached loading list:</h4>"
      content += "<h4>"+ fileName +"</h4>"
      content += "<h4>Thanks.</h4>"
      content = content + "</body></html>"

      //5、附件内容
      var workbook = new HSSFWorkbook();//创建工作簿
      var file_return = common.euInboundEmailFile($, workbook, fileName, selectDataList);
      var document = new Document(file_return.filename,file_return.outstream.toByteArray(), "application/vnd.ms-excel");
      var code1 = $.documentService.save(document)
      docs.add(code1)

      //6、承运商邮箱
      if (row.lane_type == 'Inbound' && row.agent_name == 'EASYSENT') {
        emailList.add("inbound@sunbirdlogistics.com");
      }else if (row.lane_type == 'Outbound' && row.agent_name == 'EASYSENT') {
        emailList.add("ops@sunbirdlogistics.com");
      }else {
        if (!common.isNullOrEmpty(row.agent_id)) {
          var agent_users = $.queryService.select("user").eq("carrier", row.agent_id).findAll(); // 查询数据
          logger.info("=======agent_users.length=====" + agent_users.length)
          agent_users.forEach(function (agent_user) {
            if (agent_user.email) {
              emailList.add(agent_user.email);// 添加收件人邮箱
            }
          });
        }
      }
      //如果没有联系发送失败
      if(emailList.size()==0){
          throw '无供应商邮箱信息'
      }

      //7、总部欧洲物流小组
      // var selectHqLogUserSql = "select u.user_xid,u.email,u.common_name from tri_md_user_organization t left join tri_user u on t.user_gid = u.user_gid left join tri_md_organization o on o.id = t.working_group_sub_id where u.email is not null and t.business_unit_code = 'CMBU' and o.code like '%欧洲%'"
      // logger.info("=======selectHqLogUserSql=====" + selectHqLogUserSql)
      // var selectHqLogUserList = $.queryService.jdbcTemplate.queryForList(selectHqLogUserSql);
      // if (selectHqLogUserList.length <= 0) {
      //   throw '未找到对应总部物流小组数据';
      // }
      // var emailCopySet = new java.util.HashSet();
      // for (var i = 0; i < selectHqLogUserList.length; i++) {
      //   emailCopySet.add(selectHqLogUserList[i].email)
      // }
      // emailCopySet.forEach(function (emailCopy) {
      //   emailCopyList.add(emailCopy);
      // )}
      emailList.add("TSL_EU_International_Logistics@trinasolar.com")
      //8、欧洲物流小组
      emailCopyList.add("mbu.logistics@trinasolar.com")

      logger.info("emailList=======11111==="+emailList);
      logger.info("emailCopyList=======11111==="+emailCopyList);
      // if (otmHost.indexOf('otms.trinasolar')<0) {
        emailList.clear()
        emailList.add("ian.gao@logwirecloud.com");//gaoyang测试账号
        emailList.add("xu.zhou@trinasolar.com");//gaoyang测试账号
        emailList.add("bowang.li@trinasolar.com");//gaoyang测试账号
        emailCopyList.clear()
        emailCopyList.add("zhijian.wang@trinasolar.com");//gaoyang测试账号
      // }
      logger.info("emailList=========="+emailList.size());
      //每个订单发送一次
      messageEmailService.send(title, content, emailList, emailCopyList, docs, "trina_solar_account");//标题、内容、收件人、附件、消息配置代码
        if (isCancel == 'Y') {
          emailFlag="0"
        }else {
          emailFlag="1"
        }
      }catch(e){
        if (isCancel == 'Y') {
          emailFlag="1"
        }else {
          emailFlag="0"
        }
        returnFlag = 'F';
        errorMessag = e;
        logger.info("邮件发送失败===:"+e.toString());
      }
      returnMap.put("emailFlag", emailFlag);
      returnMap.put("returnFlag", returnFlag);
      returnMap.put("errorMessag", errorMessag);
    return  returnMap;
}


//欧洲agent常规账单附件sheet页配置公共方法
common.euInboundEmailFile = function($, workbook, fileName, selectDataList){

  var sheet1 = workbook.createSheet("sheet1"); //sheet1
  //一个字符256列宽-一个汉字占两个字符
  sheet1.setColumnWidth(0, 12*256);//列宽---PORT港口
  sheet1.setColumnWidth(1, 12*256);//列宽---Booking NO
  sheet1.setColumnWidth(2, 12*256);//列宽---B/LNumber
  sheet1.setColumnWidth(3, 12*256);//列宽---Lot No.
  sheet1.setColumnWidth(4, 12*256);//列宽---GPINo
  sheet1.setColumnWidth(5, 12*256);//列宽---Type
  sheet1.setColumnWidth(6, 12*256);//列宽---Power Class
  sheet1.setColumnWidth(7, 12*256);//列宽---Qty
  sheet1.setColumnWidth(8, 12*256);//列宽---Customer
  sheet1.setColumnWidth(9, 12*256);//列宽---PartNo
  sheet1.setColumnWidth(10, 12*256);//列宽---TotalVol(w)
  sheet1.setColumnWidth(11, 12*256);//列宽---Container
  sheet1.setColumnWidth(12, 12*256);//列宽---Seal
  sheet1.setColumnWidth(13, 12*256);//列宽---PKGS
  sheet1.setColumnWidth(14, 12*256);//列宽---GW
  sheet1.setColumnWidth(15, 12*256);//列宽---MEA
  sheet1.setColumnWidth(16, 12*256);//列宽---Remark
  sheet1.setColumnWidth(17, 12*256);//列宽---Distribution/Utility
  sheet1.setColumnWidth(18, 12*256);//列宽---Notify Party
  sheet1.setColumnWidth(19, 12*256);//列宽---M VSL/VOY
  sheet1.setColumnWidth(20, 12*256);//列宽---M ETD
  sheet1.setColumnWidth(21, 12*256);//列宽---M ETA
  sheet1.setColumnWidth(22, 12*256);//列宽---DM+DT

  //三、设置style
  //四、填充数据
    // a、首行数据
  var row0 = sheet1.createRow(0);  //第一行
  var cell0Value_list = ["PORT港口", "Booking NO.", "B/L", "Lot No.", "GPINo. ", "Type", "Power", "Qty", "Customer", "PartNo.", "TotalVol(w)", "Container No.", "Seal No.", "PKGS", "GW", "MEA", "Remark", "Distribution/Utility", "Notify Party", "M VSL/VOY", "M ETD", "M ETA", "DM+DT"];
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
  var value_title_list = ["discharge_port_name", "booking_no", "bl_no", "lot_no", "gpino", "product", "power", "qty", "customer_name", "partno", "tmw", "container_no", "seal_no", "pallets", "weight", "volumn", "equipment", "channel", "agent_name", "m_vsl_voy", "m_etd", "m_eta", "dmdt"];
  var rowNum = 1;
  var cellStyle2 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var cellStyle3 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
  var dataFormat = workbook.createDataFormat();
  cellStyle3.setDataFormat(dataFormat.getFormat("0.0000"));
  for (var i = 0; i < selectDataList.length; i++) {
    // 创建数据行对象
    var rown = sheet1.createRow(rowNum);
    // 根据顺序设置style及填写数据
    for (var k = 0; k < value_title_list.length; k++) {
      var rown_cellk = rown.createCell(k);
      rown_cellk.setCellStyle(cellStyle2);
      var value = common.isNullOrEmpty(selectDataList[i].get(value_title_list[k])) ? '' : selectDataList[i].get(value_title_list[k]).toString();
      if(k==20 || k==21){
        logger.info("============[k]==========" + k);
        logger.info("============value_title_list[k]==========" + value_title_list[k]);
        logger.info("============value==========" + value);
        rown_cellk.setCellValue(common.isNullOrEmpty(value)?value:common.getNewDayToDayStr(new Date(value)));
      }else{
        rown_cellk.setCellValue(value);
      }
    }
    rowNum++;
  }
  //冻结第一、二行
  sheet1.createFreezePane(0, 0);

  var outstream = new ByteArrayOutputStream();
  workbook.write(outstream);
  workbook.close();
  var file_return = common.hashMap();
  file_return.put("filename",fileName +".xls");
  file_return.put("outstream",outstream);
  return file_return;
}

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
